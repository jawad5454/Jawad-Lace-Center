import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { db } from "@/lib/offlineDb";
import { useToast } from "@/components/ui/use-toast";
import { todayISO } from "@/lib/khataHelpers";
import { usePermissions } from "@/lib/roles";

export default function AddKhataEntryDialog({ open, onOpenChange, party, onSaved }) {
  const { toast } = useToast();
  const [form, setForm] = useState({ type: "give", amount: "", note: "", date: todayISO() });
  const [saving, setSaving] = useState(false);
  const { isStaff } = usePermissions();

  useEffect(() => { if (open) setForm({ type: "give", amount: "", note: "", date: todayISO() }); }, [open]);

  const submit = async () => {
    const amt = Number(form.amount) || 0;
    if (amt <= 0) { toast({ title: "Enter a valid amount", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const entry = await db.KhataEntry.create({
        party_id: party.id,
        party_name: party.name,
        type: form.type,
        amount: amt,
        note: form.note,
        date: form.date,
      });
      toast({ title: form.type === "give" ? "Udhaar recorded" : "Payment received", duration: 1500 });
      onSaved?.(entry);
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Could not save entry", variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{party?.name} · حساب کٹنا</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setForm({ ...form, type: "give" })}
              className={`rounded-xl py-3 text-sm font-bold border-2 transition-colors ${form.type === "give" ? "bg-orange-500 text-white border-orange-500" : "bg-white border-slate-200 text-slate-600"}`}>
              Udhaar Dena<br /><span className="text-[10px] opacity-80">ادھار دینا</span>
            </button>
            <button type="button" onClick={() => setForm({ ...form, type: "receive" })}
              className={`rounded-xl py-3 text-sm font-bold border-2 transition-colors ${form.type === "receive" ? "bg-emerald-500 text-white border-emerald-500" : "bg-white border-slate-200 text-slate-600"}`}>
              Wasool Karna<br /><span className="text-[10px] opacity-80">وصول کرنا</span>
            </button>
          </div>
          <div>
            <Label>Amount · رقم</Label>
            <Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0" inputMode="decimal" dir="ltr" autoFocus />
          </div>
          <div>
            <Label>Date · تاریخ</Label>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} dir="ltr" disabled={isStaff} />
          </div>
          <div>
            <Label>Note · نوٹ</Label>
            <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Optional" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>{saving ? "Saving…" : "Save Entry"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}