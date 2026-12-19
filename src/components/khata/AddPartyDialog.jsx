import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PARTY_TYPES } from "@/lib/khataHelpers";
import { db } from "@/lib/offlineDb";
import { useToast } from "@/components/ui/use-toast";

export default function AddPartyDialog({ open, onOpenChange, onSaved, party }) {
  const { toast } = useToast();
  const isEdit = !!party;
  const [form, setForm] = useState({ name: "", phone: "", type: "customer", opening_balance: 0, note: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (party) setForm({ name: party.name || "", phone: party.phone || "", type: party.type || "customer", opening_balance: party.opening_balance || 0, note: party.note || "" });
      else setForm({ name: "", phone: "", type: "customer", opening_balance: 0, note: "" });
    }
  }, [open, party]);

  const submit = async () => {
    if (!form.name.trim()) { toast({ title: "Name required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.replace(/[^0-9]/g, ""),
        type: form.type,
        opening_balance: Number(form.opening_balance) || 0,
        note: form.note,
      };
      let saved;
      if (isEdit) {
        saved = await db.KhataParty.update(party.id, payload);
        toast({ title: "Party updated", duration: 1500 });
      } else {
        saved = await db.KhataParty.create(payload);
        toast({ title: "Party added", duration: 1500 });
      }
      onSaved?.(saved);
      onOpenChange(false);
    } catch (e) {
      toast({ title: isEdit ? "Could not update party" : "Could not add party", variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{isEdit ? "Edit Party · پارٹی تبدیل" : "Add Party · نئی پارٹی"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Name · نام</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Customer / supplier name" />
          </div>
          <div>
            <Label>Phone (WhatsApp) · فون</Label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="92xxxxxxxxxx" inputMode="tel" dir="ltr" />
          </div>
          <div>
            <Label>Type · قسم</Label>
            <div className="grid grid-cols-3 gap-1.5">
              {PARTY_TYPES.map((p) => (
                <button key={p.value} type="button" onClick={() => setForm({ ...form, type: p.value })}
                  className={`rounded-lg py-2 text-xs font-semibold border-2 transition-colors ${form.type === p.value ? "text-white" : "bg-white border-slate-200 text-slate-600"}`}
                  style={form.type === p.value ? { backgroundColor: p.color, borderColor: p.color } : {}}>
                  {p.label}<br /><span className="text-[10px] opacity-80">{p.labelUr}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label>Opening Balance · ابتدائی بیلنس</Label>
            <Input type="number" value={form.opening_balance} onChange={(e) => setForm({ ...form, opening_balance: e.target.value })} placeholder="0 (positive = party owes you)" inputMode="decimal" dir="ltr" />
          </div>
          <div>
            <Label>Note · نوٹ</Label>
            <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Optional" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}