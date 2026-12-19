import { useState, useEffect } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { useLanguage } from "@/lib/i18n";
import { BACKGROUND_COLORS } from "@/lib/colors";
import { Trash2, Sparkles } from "lucide-react";

export default function EditItemDialog({ open, onOpenChange, item, onSaved }) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [retailPrice, setRetailPrice] = useState("");
  const [wholesalePrice, setWholesalePrice] = useState("");
  const [priority, setPriority] = useState(0);
  const [bgColor, setBgColor] = useState("#ffffff");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (item) {
      setName(item.name || "");
      setPrice(item.price ?? "");
      setRetailPrice(item.retail_price ?? "");
      setWholesalePrice(item.wholesale_price ?? "");
      setPriority(item.priority ?? 0);
      setBgColor(item.bg_color || "#ffffff");
    }
  }, [item]);

  const handleDelete = async () => {
    if (!item) return;
    setSaving(true);
    try {
      await base44.entities.StockItem.delete(item.id);
      toast({ title: "Item deleted", duration: 1500 });
      onSaved?.({ ...item, _deleted: true });
      onOpenChange(false);
    } catch (e) {}
    setSaving(false);
  };

  const handleSubmit = async () => {
    if (!name.trim() || !price) return;
    setSaving(true);
    try {
      const updated = {
        name: name.trim(),
        price: Number(price),
        retail_price: Number(retailPrice) || 0,
        wholesale_price: Number(wholesalePrice) || 0,
        priority: Number(priority) || 0,
        bg_color: bgColor,
      };
      await base44.entities.StockItem.update(item.id, updated);
      toast({ title: t("item.editSaved"), duration: 1500 });
      onSaved?.({ ...item, ...updated });
      onOpenChange(false);
    } catch (e) {}
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("item.editItem")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label className="mb-1.5 block">{t("item.name")}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("item.name")} />
          </div>
          <div>
            <Label className="mb-1.5 block">{t("item.price")} <span className="text-[11px] text-amber-600 font-normal">· Buying price (owner only)</span></Label>
            <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="mb-1.5 block text-emerald-700">Retail · پرچون <span className="text-[10px] text-slate-400 font-normal">(+42%)</span></Label>
              <Input type="number" value={retailPrice} onChange={(e) => setRetailPrice(e.target.value)} placeholder="0" />
            </div>
            <div>
              <Label className="mb-1.5 block text-blue-700">Wholesale · تھوک <span className="text-[10px] text-slate-400 font-normal">(+15%)</span></Label>
              <Input type="number" value={wholesalePrice} onChange={(e) => setWholesalePrice(e.target.value)} placeholder="0" />
            </div>
          </div>
          <button type="button" onClick={() => { const p = Number(price) || 0; setRetailPrice(Math.round(p * 1.42)); setWholesalePrice(Math.round(p * 1.15)); }} className="text-[11px] text-primary font-semibold flex items-center gap-1 -mt-2">
            <Sparkles size={11} /> Auto-calculate from buying price (42% / 15%)
          </button>
          <p className="text-[11px] text-slate-400">Customers see only Retail &amp; Wholesale prices — never the buying price.</p>
          <div>
            <Label className="mb-1.5 block">{t("item.priority")}</Label>
            <Input type="number" value={priority} onChange={(e) => setPriority(e.target.value)} placeholder="0" />
            <p className="text-[11px] text-slate-400 mt-1">{t("item.priorityHint")}</p>
          </div>
          <div>
            <Label className="mb-1.5 block">Background</Label>
            <div className="flex flex-wrap gap-2 items-center">
              {BACKGROUND_COLORS.map((c) => (
                <button key={c.hex} type="button" onClick={() => setBgColor(c.hex)}
                  className={`w-8 h-8 rounded-lg border-2 transition-all ${bgColor === c.hex ? "border-slate-900 scale-110" : "border-slate-200"}`}
                  style={{ backgroundColor: c.hex }} title={c.name} />
              ))}
              <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="w-8 h-8 rounded-lg border-2 border-slate-200 cursor-pointer" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button onClick={handleSubmit} disabled={saving}>{saving ? t("common.saving") : t("common.confirm")}</Button>
        </DialogFooter>
        <div className="pt-3 border-t border-slate-100 mt-2">
          <Button variant="destructive" onClick={handleDelete} disabled={saving} className="w-full"><Trash2 size={14} className="ml-2" />Delete Item</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}