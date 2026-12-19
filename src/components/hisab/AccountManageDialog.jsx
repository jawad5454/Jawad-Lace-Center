import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { db } from "@/lib/offlineDb";

const COLORS = ["#0f172a", "#10b981", "#3b82f6", "#8b5cf6", "#f59e0b", "#94a3b8", "#f43f5e", "#06b6d4", "#ef4444", "#64748b"];

export default function AccountManageDialog({ open, onOpenChange, accounts, onChanged }) {
  const { toast } = useToast();
  const [balances, setBalances] = useState({});
  const [newName, setNewName] = useState("");
  const [newUrdu, setNewUrdu] = useState("");
  const [newColor, setNewColor] = useState(COLORS[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      const map = {};
      accounts.forEach((a) => { map[a.id] = String(a.starting_balance || 0); });
      setBalances(map);
      setNewName(""); setNewUrdu(""); setNewColor(COLORS[0]);
    }
  }, [open, accounts]);

  const handleSaveBalances = async () => {
    setSaving(true);
    try {
      const updates = accounts.map((a) => db.HisabAccount.update(a.id, { starting_balance: Number(balances[a.id]) || 0 }));
      await Promise.all(updates);
      toast({ title: "Starting balances saved" });
      onChanged?.();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Could not save", variant: "destructive" });
    }
    setSaving(false);
  };

  const handleAdd = async () => {
    if (!newName.trim()) { toast({ title: "Enter account name", variant: "destructive" }); return; }
    setSaving(true);
    try {
      await db.HisabAccount.create({
        name: newName.trim(), name_urdu: newUrdu.trim() || newName.trim(),
        kind: "custom", role: "asset", color: newColor,
        sort_order: (accounts.length || 0) + 10, is_default: false, starting_balance: 0,
      });
      toast({ title: "Account added" });
      setNewName(""); setNewUrdu("");
      onChanged?.();
    } catch (e) {
      toast({ title: "Could not add", variant: "destructive" });
    }
    setSaving(false);
  };

  const handleDelete = async (a) => {
    if (!confirm(`Delete "${a.name}"? Its transactions remain but lose this account link.`)) return;
    try {
      await db.HisabAccount.delete(a.id);
      toast({ title: "Account removed" });
      onChanged?.();
    } catch (e) {
      toast({ title: "Could not delete", variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Manage Accounts · اکاؤنٹس</DialogTitle></DialogHeader>
        <div className="space-y-2 py-1">
          <p className="text-xs text-slate-500">Set the current opening balance for each account. These are your starting point — later entries adjust them automatically.</p>
          {accounts.map((a) => (
            <div key={a.id} className="flex items-center gap-2 bg-slate-50 rounded-xl p-2.5 border border-slate-200">
              <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: a.color }} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-900 truncate">{a.name}</p>
                {a.name_urdu && a.name_urdu !== a.name && <p className="text-[11px] text-slate-400 truncate">{a.name_urdu}</p>}
              </div>
              <Input type="number" inputMode="decimal" value={balances[a.id] ?? ""} onChange={(e) => setBalances((p) => ({ ...p, [a.id]: e.target.value }))} className="w-24 tabular-nums text-right" />
              <button onClick={() => handleDelete(a)} className="p-1.5 text-slate-300 hover:text-red-500"><Trash2 size={16} /></button>
            </div>
          ))}

          <div className="pt-3 border-t border-slate-200 mt-3">
            <p className="text-xs font-semibold text-slate-600 mb-2">Add new account</p>
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="English name" className="mb-2" />
            <Input value={newUrdu} onChange={(e) => setNewUrdu(e.target.value)} placeholder="اردو نام (optional)" dir="rtl" className="mb-2" />
            <div className="flex items-center gap-1.5 mb-2">
              {COLORS.map((c) => (
                <button key={c} onClick={() => setNewColor(c)} className={`w-6 h-6 rounded-full transition-transform ${newColor === c ? "ring-2 ring-offset-1 ring-slate-900 scale-110" : ""}`} style={{ backgroundColor: c }} />
              ))}
            </div>
            <Button onClick={handleAdd} disabled={saving} variant="outline" className="w-full"><Plus size={16} /> Add account</Button>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button onClick={handleSaveBalances} disabled={saving} className="bg-slate-900 text-white hover:bg-slate-800">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save balances"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}