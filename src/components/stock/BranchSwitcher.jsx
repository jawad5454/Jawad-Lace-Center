import { useState, useEffect } from "react";
import { db } from "@/lib/offlineDb";
import { useBranch } from "@/lib/branchContext";
import { useLanguage } from "@/lib/i18n";
import { Store, Check, ChevronDown, Plus, Layers } from "lucide-react";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger,
} from "@/components/ui/sheet";
import { usePermissions } from "@/lib/roles";

export default function BranchSwitcher({ compact = false }) {
  const { t } = useLanguage();
  const { selectedBranches, setSelectedBranches, getActiveBranchId } = useBranch();
  const { canManage } = usePermissions();
  const [open, setOpen] = useState(false);
  const [branches, setBranches] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newAddr, setNewAddr] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    db.Branch.list("-created_date", 50).then(setBranches).catch(() => {});
  }, [open]);

  const activeId = getActiveBranchId();
  const activeBranch = branches.find((b) => b.id === activeId);
  const label = selectedBranches.length === 0
    ? t("nav.allBranches")
    : activeBranch?.name || t("nav.branchNo1");

  const handleSelect = (id) => {
    if (id === "__all") setSelectedBranches([]);
    else setSelectedBranches([id]);
    setOpen(false);
  };

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const created = await db.Branch.create({ name: newName.trim(), address: newAddr.trim() });
      setBranches((prev) => [...prev, created]);
      setNewName(""); setNewAddr(""); setShowAdd(false);
    } catch (e) {}
    setSaving(false);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button className={`flex items-center gap-1.5 ${compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-sm"} bg-white border border-slate-200 rounded-full text-slate-700 font-medium hover:bg-slate-50 transition-colors shrink-0`}>
          <Store size={compact ? 13 : 15} className="text-primary" />
          <span className="truncate max-w-[100px]">{label}</span>
          <ChevronDown size={compact ? 12 : 14} className="text-slate-400" />
        </button>
      </SheetTrigger>
      <SheetContent side="bottom" className="max-w-md mx-auto rounded-t-3xl">
        <SheetHeader>
          <SheetTitle className="text-base">{t("nav.selectBranch")}</SheetTitle>
        </SheetHeader>
        <div className="space-y-1.5 mt-3 max-h-[50vh] overflow-y-auto">
          <button
            onClick={() => handleSelect("__all")}
            className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-3 transition-colors ${selectedBranches.length === 0 ? "bg-primary text-primary-foreground" : "bg-white border border-slate-200 hover:bg-slate-50"}`}
          >
            <Layers size={18} />
            <span className="flex-1 text-left font-medium text-sm">{t("nav.allBranches")}</span>
            {selectedBranches.length === 0 && <Check size={18} />}
          </button>
          <div className="h-px bg-slate-100 my-1.5" />
          {branches.map((b) => (
            <button
              key={b.id}
              onClick={() => handleSelect(b.id)}
              className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-3 transition-colors ${selectedBranches.length === 1 && selectedBranches[0] === b.id ? "bg-primary text-primary-foreground" : "bg-white border border-slate-200 hover:bg-slate-50"}`}
            >
              <Store size={18} />
              <div className="flex-1 text-left min-w-0">
                <p className="font-medium text-sm truncate">{b.name}</p>
                {b.address && <p className="text-[11px] opacity-70 truncate">{b.address}</p>}
              </div>
              {selectedBranches.length === 1 && selectedBranches[0] === b.id && <Check size={18} />}
            </button>
          ))}
        </div>

        {canManage && !showAdd && (
          <button onClick={() => setShowAdd(true)} className="w-full flex items-center justify-center gap-2 mt-3 py-2.5 text-sm font-medium text-primary border border-primary/30 rounded-xl hover:bg-primary/5 transition-colors">
            <Plus size={16} /> {t("nav.addBranch")}
          </button>
        )}

        {showAdd && (
          <div className="mt-3 space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t("nav.branchName")} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary" />
            <input value={newAddr} onChange={(e) => setNewAddr(e.target.value)} placeholder={t("nav.branchAddress")} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary" />
            <div className="flex gap-2">
              <button onClick={() => setShowAdd(false)} className="flex-1 py-2 text-sm border border-slate-200 rounded-lg">Cancel</button>
              <button onClick={handleAdd} disabled={saving || !newName.trim()} className="flex-1 py-2 text-sm bg-primary text-primary-foreground rounded-lg disabled:opacity-50">{saving ? "..." : "Add"}</button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}