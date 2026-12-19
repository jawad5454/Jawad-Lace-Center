import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, ArrowRight } from "lucide-react";
import { db } from "@/lib/offlineDb";
import { todayISO } from "@/lib/hisabDefaults";
import BottomSheetSelect from "@/components/ui/BottomSheetSelect";

export default function HawalaDialog({ open, onOpenChange, accounts, onSaved }) {
  const { toast } = useToast();
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setFromId(accounts[0]?.id || "");
      setToId(accounts[1]?.id || "");
      setAmount("");
    }
  }, [open, accounts]);

  const handleSubmit = async () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) { toast({ title: "Amount likhein", variant: "destructive" }); return; }
    if (!fromId || !toId) { toast({ title: "Dono accounts chunein", variant: "destructive" }); return; }
    if (fromId === toId) { toast({ title: "Accounts alag hone chahiye", variant: "destructive" }); return; }
    const fromAcc = accounts.find((a) => a.id === fromId);
    const toAcc = accounts.find((a) => a.id === toId);
    setSaving(true);
    try {
      await db.HisabTransaction.create({
        type: "transfer",
        from_account_id: fromId, from_account_name: fromAcc?.name || null,
        to_account_id: toId, to_account_name: toAcc?.name || null,
        amount: amt, date: todayISO(),
      });
      toast({ title: "حوالہ محفوظ ✓", duration: 1100 });
      onSaved?.();
      onOpenChange(false);
    } catch { toast({ title: "Could not save", variant: "destructive" }); }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Hawala · حوالہ</DialogTitle></DialogHeader>
        <div className="space-y-3 py-1">
          <div>
            <Label className="mb-1 block text-xs">From · سے</Label>
            <BottomSheetSelect
              value={fromId}
              onChange={setFromId}
              label="From · سے"
              placeholder="Select account"
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            />
          </div>
          <div className="flex justify-center"><ArrowRight size={16} className="text-slate-300 rotate-90" /></div>
          <div>
            <Label className="mb-1 block text-xs">To · تک</Label>
            <BottomSheetSelect
              value={toId}
              onChange={setToId}
              label="To · تک"
              placeholder="Select account"
              options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            />
          </div>
          <div>
            <Label className="mb-1 block text-xs">Amount · رقم</Label>
            <Input type="number" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className="text-lg font-bold tabular-nums" autoFocus />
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