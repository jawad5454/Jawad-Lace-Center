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
import { useBranch } from "@/lib/branchContext";
import { BACKGROUND_COLORS } from "@/lib/colors";
import BottomSheetSelect from "@/components/ui/BottomSheetSelect";

export default function AddItemDialog({ open, onOpenChange, category }) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const { getActiveBranchId } = useBranch();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [retailPrice, setRetailPrice] = useState("");
  const [wholesalePrice, setWholesalePrice] = useState("");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [saving, setSaving] = useState(false);
  const [existingItems, setExistingItems] = useState([]);
  const [copyFromId, setCopyFromId] = useState("");

  useEffect(() => {
    if (open && category) {
      base44.entities.StockItem.filter({ category }, "sort_order", 500).then((raw) => { const items = Array.isArray(raw) ? raw : (raw && raw.items) || []; setExistingItems(items.filter((i) => i.name)); });
    }
  }, [open, category]);

  const handleSubmit = async () => {
    if (!name.trim() || !price) {
      toast({ title: "Error", description: "Enter name and price", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const maxOrder = existingItems.reduce((max, i) => Math.max(max, i.sort_order || 0), 0);
      const sourceItem = existingItems.find((i) => i.id === copyFromId);
      await base44.entities.StockItem.create({
        name: name.trim(),
        category,
        price: Number(price),
        retail_price: Number(retailPrice) || 0,
        wholesale_price: Number(wholesalePrice) || 0,
        color_quantities: {},
        total_quantity: 0,
        total_amount: 0,
        sort_order: maxOrder + 1,
        bg_color: bgColor,
        custom_colors: sourceItem?.custom_colors || [],
        color_bg_colors: sourceItem?.color_bg_colors || {},
        color_text_colors: sourceItem?.color_text_colors || {},
        color_limits: sourceItem?.color_limits || {},
        branch_id: getActiveBranchId() || "",
      });
      toast({ title: "Item added", description: `"${name.trim()}" added successfully` });
      setName(""); setPrice(""); setRetailPrice(""); setWholesalePrice(""); setBgColor("#ffffff"); setCopyFromId("");
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Error", description: "Item could not be added", variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New Item</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label className="mb-1.5 block">Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Item name" />
          </div>
          <div>
            <Label className="mb-1.5 block">Price <span className="text-[11px] text-amber-600 font-normal">· Buying price</span></Label>
            <Input type="number" value={price} onChange={(e) => { const p = e.target.value; setPrice(p); const n = Number(p) || 0; setRetailPrice(Math.round(n * 1.42)); setWholesalePrice(Math.round(n * 1.15)); }} placeholder="0" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="mb-1.5 block text-emerald-700">Retail <span className="text-[10px] text-slate-400 font-normal">(+42%)</span></Label>
              <Input type="number" value={retailPrice} onChange={(e) => setRetailPrice(e.target.value)} placeholder="0" />
            </div>
            <div>
              <Label className="mb-1.5 block text-blue-700">Wholesale <span className="text-[10px] text-slate-400 font-normal">(+15%)</span></Label>
              <Input type="number" value={wholesalePrice} onChange={(e) => setWholesalePrice(e.target.value)} placeholder="0" />
            </div>
          </div>
          <div>
            <Label className="mb-1.5 block">{t("item.copyFrom")}</Label>
            <BottomSheetSelect
              value={copyFromId}
              onChange={setCopyFromId}
              label={t("item.copyFrom")}
              placeholder={t("item.none")}
              options={[{ value: "", label: t("item.none") }, ...existingItems.map((i) => ({ value: i.id, label: i.name }))]}
            />
            {copyFromId && <p className="text-[11px] text-blue-600 mt-1">Color details, background colors, and limits will be copied</p>}
          </div>
          <div>
            <Label className="mb-1.5 block">Background color</Label>
            <div className="flex flex-wrap gap-2 mt-2 items-center">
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
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving}>{saving ? "Saving..." : "Add"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}