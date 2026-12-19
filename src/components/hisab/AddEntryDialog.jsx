import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { Loader2 } from "lucide-react";
import { db } from "@/lib/offlineDb";
import { SAVINGS_POTENTIAL_OPTIONS, todayISO } from "@/lib/hisabDefaults";
import { usePermissions } from "@/lib/roles";
import BottomSheetSelect from "@/components/ui/BottomSheetSelect";

const ENTRY_TYPES = [
  { value: "expense", label: "Expense", labelUrdu: "خرچ", color: "#ef4444", icon: "−" },
  { value: "income", label: "Income", labelUrdu: "آمد", color: "#10b981", icon: "+" },
  { value: "transfer", label: "Transfer", labelUrdu: "منتقلی", color: "#3b82f6", icon: "→" },
];

export default function AddEntryDialog({ open, onOpenChange, accounts, onSaved }) {
  const { toast } = useToast();
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayISO());
  const [savings, setSavings] = useState("0");
  const [saving, setSaving] = useState(false);
  const { isStaff } = usePermissions();

  useEffect(() => {
    if (open) {
      setType("expense"); setAmount(""); setCategory(""); setNote(""); setDate(todayISO()); setSavings("0");
      setFromId(accounts[0]?.id || "");
      setToId(accounts[0]?.id || "");
    }
  }, [open, accounts]);

  const needsFrom = type === "expense" || type === "transfer";
  const needsTo = type === "income" || type === "transfer";

  const handleSubmit = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) { toast({ title: "Enter amount", variant: "destructive" }); return; }
    if (needsFrom && !fromId) { toast({ title: "Select 'from' account", variant: "destructive" }); return; }
    if (needsTo && !toId) { toast({ title: "Select 'to' account", variant: "destructive" }); return; }
    if (type === "transfer" && fromId === toId) { toast({ title: "Accounts must differ", variant: "destructive" }); return; }
    const fromAcc = accounts.find((a) => a.id === fromId);
    const toAcc = accounts.find((a) => a.id === toId);
    setSaving(true);
    try {
      await db.HisabTransaction.create({
        type,
        from_account_id: needsFrom ? fromId : null,
        from_account_name: fromAcc?.name || null,
        to_account_id: needsTo ? toId : null,
        to_account_name: toAcc?.name || null,
        amount: amt,
        category: category.trim() || null,
        savings_potential: type === "expense" ? savings : null,
        note: note.trim() || null,
        date,
      });
      toast({ title: "Entry saved" });
      onSaved?.();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Could not save", variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Hisab Entry · حساب اندراج</DialogTitle></DialogHeader>
        <div className="space-y-3 py-1">
          <div className="grid grid-cols-3 gap-2">
            {ENTRY_TYPES.map((tp) => (
              <button key={tp.value} onClick={() => setType(tp.value)}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-2 border-2 transition-colors ${type === tp.value ? "text-white" : "bg-card border-slate-200 text-slate-600"}`}
                style={type === tp.value ? { backgroundColor: tp.color, borderColor: tp.color } : {}}>
                <span className="text-lg font-bold leading-none">{tp.icon}</span>
                <span className="text-[11px] font-medium">{tp.label}</span>
              </button>
            ))}
          </div>

          <div>
            <Label className="mb-1 block text-xs">Amount (Rs) · رقم</Label>
            <Input type="number" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className="text-lg font-bold tabular-nums" autoFocus />
          </div>

          {needsFrom && (
            <div>
              <Label className="mb-1 block text-xs">From · سے</Label>
              <BottomSheetSelect
                value={fromId}
                onChange={setFromId}
                label="From · سے"
                placeholder="Select account"
                options={[{ value: "", label: "Select account" }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]}
              />
            </div>
          )}
          {needsTo && (
            <div>
              <Label className="mb-1 block text-xs">To · تک</Label>
              <BottomSheetSelect
                value={toId}
                onChange={setToId}
                label="To · تک"
                placeholder="Select account"
                options={[{ value: "", label: "Select account" }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]}
              />
            </div>
          )}

          <div>
            <Label className="mb-1 block text-xs">Category · کیٹگری (optional)</Label>
            <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Rent, Tea, Transport" />
          </div>

          {type === "expense" && (
            <div>
              <Label className="mb-1 block text-xs">Savings potential · بچت امکان</Label>
              <div className="grid grid-cols-3 gap-2">
                {SAVINGS_POTENTIAL_OPTIONS.map((opt) => (
                  <button key={opt.value} onClick={() => setSavings(opt.value)}
                    className={`rounded-lg py-1.5 text-[11px] font-medium border-2 transition-colors ${savings === opt.value ? "text-white" : "bg-card border-slate-200 text-slate-600"}`}
                    style={savings === opt.value ? { backgroundColor: opt.color, borderColor: opt.color } : {}}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <Label className="mb-1 block text-xs">Note · نوٹ (optional)</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Any detail" />
          </div>
          <div>
            <Label className="mb-1 block text-xs">Date · تاریخ</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={isStaff} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving} className="bg-foreground text-background hover:bg-foreground/90">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save · محفوظ"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}