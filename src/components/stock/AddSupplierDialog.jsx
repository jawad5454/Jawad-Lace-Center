import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { db } from "@/lib/offlineDb";
import { useToast } from "@/components/ui/use-toast";
import { Loader2 } from "lucide-react";

export default function AddSupplierDialog({ open, onOpenChange, onCreated }) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim() || !whatsapp.trim()) {
      toast({ title: "Error", description: "Enter name and WhatsApp number", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const supplier = await db.Supplier.create({
        name: name.trim(),
        whatsapp_number: whatsapp.trim().replace(/[^0-9]/g, ""),
      });
      toast({ title: "Supplier added" });
      setName(""); setWhatsapp("");
      onCreated?.(supplier);
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Error", variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Add Supplier</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label className="mb-1.5 block">Supplier name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. ABC Traders" />
          </div>
          <div>
            <Label className="mb-1.5 block">WhatsApp number</Label>
            <Input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="e.g. 923001234567" dir="ltr" />
            <p className="text-[10px] text-slate-400 mt-1">With country code, without 0 or +</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving}>{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}