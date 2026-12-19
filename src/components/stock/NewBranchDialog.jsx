import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { db } from "@/lib/offlineDb";
import { useToast } from "@/components/ui/use-toast";
import { useLanguage } from "@/lib/i18n";
import { Loader2, Copy, CheckSquare, FilePlus, Check } from "lucide-react";
import BottomSheetSelect from "@/components/ui/BottomSheetSelect";

export default function NewBranchDialog({ open, onOpenChange, onCreated }) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState("all"); // "all" | "some" | "empty"
  const [branches, setBranches] = useState([]);
  const [sourceBranchId, setSourceBranchId] = useState("");
  const [sourceItems, setSourceItems] = useState([]);
  const [selectedItemIds, setSelectedItemIds] = useState(new Set());
  const [loadingItems, setLoadingItems] = useState(false);

  useEffect(() => {
    if (!open) return;
    db.Branch.list("-created_date", 50).then((list) => {
      setBranches(list);
      if (list.length > 0 && !sourceBranchId) setSourceBranchId(list[0].id);
    }).catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!sourceBranchId || mode === "empty") { setSourceItems([]); return; }
    setLoadingItems(true);
    setSelectedItemIds(new Set());
    db.StockItem.filter({ branch_id: sourceBranchId }, "sort_order", 500).then((items) => {
      setSourceItems(items);
      if (mode === "all") setSelectedItemIds(new Set(items.map((i) => i.id)));
    }).catch(() => setSourceItems([])).finally(() => setLoadingItems(false));
  }, [sourceBranchId, mode]);

  const toggleItem = (id) => {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const buildClone = (item, branchId) => ({
    name: item.name,
    category: item.category,
    price: item.price,
    retail_price: item.retail_price || 0,
    wholesale_price: item.wholesale_price || 0,
    sort_order: item.sort_order || 0,
    priority: item.priority || 0,
    bg_color: item.bg_color || "",
    custom_colors: item.custom_colors || [],
    removed_colors: item.removed_colors || [],
    color_bg_colors: item.color_bg_colors || {},
    color_text_colors: item.color_text_colors || {},
    color_limits: item.color_limits || {},
    color_steps: item.color_steps || {},
    color_quantities: {},
    total_quantity: 0,
    total_amount: 0,
    image_url: item.image_url || "",
    scan_profile: item.scan_profile || null,
    color_markers: item.color_markers || {},
    color_signatures: item.color_signatures || {},
    branch_id: branchId,
    master_item_id: item.id,
  });

  const handleSubmit = async () => {
    if (!name.trim()) { toast({ title: "Error", description: "Enter a name", variant: "destructive" }); return; }
    if ((mode === "all" || mode === "some") && !sourceBranchId) { toast({ title: "Error", description: "Select a source branch", variant: "destructive" }); return; }
    if (mode === "some" && selectedItemIds.size === 0) { toast({ title: "Error", description: "Select at least one item", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const branch = await db.Branch.create({ name: name.trim(), address: address.trim(), phone: phone.trim() });

      if (mode === "all" || mode === "some") {
        const toClone = mode === "all" ? sourceItems : sourceItems.filter((i) => selectedItemIds.has(i.id));
        if (toClone.length > 0) {
          const clones = toClone.map((i) => buildClone(i, branch.id));
          await db.StockItem.bulkCreate(clones);
        }
        toast({ title: t("dashboard.branchAdded"), description: `${name} — ${toClone.length} items copied` });
      } else {
        toast({ title: t("dashboard.branchAdded"), description: name });
      }

      setName(""); setAddress(""); setPhone(""); setMode("empty"); setSourceBranchId(""); setSourceItems([]); setSelectedItemIds(new Set());
      onCreated?.(branch);
      onOpenChange(false);
    } catch (e) { toast({ title: "Error", variant: "destructive" }); }
    setSaving(false);
  };

  const optionCards = [
    { value: "all", icon: Copy, title: "Copy All", desc: "Source branch ke sab items copy (quantities 0)" },
    { value: "some", icon: CheckSquare, title: "Copy Some", desc: "Chuninda items copy karein" },
    { value: "empty", icon: FilePlus, title: "Start Empty", desc: "Khali branch shuru karein" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{t("dashboard.newBranch")}</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label className="mb-1.5 block">{t("dashboard.branchName")}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Branch 2" />
          </div>
          <div>
            <Label className="mb-1.5 block">{t("dashboard.branchAddress")}</Label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Address" />
          </div>
          <div>
            <Label className="mb-1.5 block">{t("dashboard.branchPhone")}</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone number" dir="ltr" />
          </div>

          {/* Stock copy options */}
          <div>
            <Label className="mb-2 block text-xs font-semibold text-slate-500 uppercase tracking-wide">Stock Options</Label>
            <div className="space-y-2">
              {optionCards.map((opt) => {
                const Icon = opt.icon;
                const selected = mode === opt.value;
                return (
                  <button key={opt.value} onClick={() => setMode(opt.value)}
                    className={`w-full flex items-start gap-3 rounded-xl p-3 border-2 transition-all text-left ${selected ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "border-slate-200 hover:border-slate-300 dark:border-zinc-700 dark:hover:border-zinc-600"}`}>
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${selected ? "bg-primary text-primary-foreground" : "bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-slate-300"}`}>
                      <Icon size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{opt.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">{opt.desc}</p>
                    </div>
                    {selected && <Check size={16} className="text-primary shrink-0 mt-1" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Source branch selector */}
          {(mode === "all" || mode === "some") && (
            <div>
              <Label className="mb-1.5 block text-xs font-semibold text-slate-500 uppercase tracking-wide">Source Branch</Label>
              <BottomSheetSelect
                value={sourceBranchId}
                onChange={setSourceBranchId}
                label="Source Branch"
                placeholder={branches.length === 0 ? "No branches available" : "Select source branch"}
                options={branches.map((b) => ({ value: b.id, label: b.name }))}
              />
            </div>
          )}

          {/* Item list for "Copy Some" */}
          {mode === "some" && sourceBranchId && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Select Items ({selectedItemIds.size})</Label>
                <button onClick={() => setSelectedItemIds(selectedItemIds.size === sourceItems.length ? new Set() : new Set(sourceItems.map((i) => i.id)))}
                  className="text-[11px] text-primary font-medium">
                  {selectedItemIds.size === sourceItems.length ? "Clear all" : "Select all"}
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-zinc-700 rounded-lg divide-y divide-slate-100 dark:divide-zinc-800">
                {loadingItems ? (
                  <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-slate-400" /></div>
                ) : sourceItems.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-4">No items in this branch</p>
                ) : (
                  sourceItems.map((item) => {
                    const checked = selectedItemIds.has(item.id);
                    return (
                      <button key={item.id} onClick={() => toggleItem(item.id)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors text-left">
                        <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 ${checked ? "bg-primary border-primary" : "border-slate-300 dark:border-zinc-600"}`}>
                          {checked && <Check size={10} className="text-primary-foreground" />}
                        </div>
                        <span className="text-sm text-slate-700 dark:text-slate-200 truncate">{item.name}</span>
                        <span className="text-[10px] text-slate-400 ml-auto shrink-0">{item.category}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : t("common.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}