import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { db } from "@/lib/offlineDb";
import { useToast } from "@/components/ui/use-toast";
import { useLanguage } from "@/lib/i18n";
import { BACKGROUND_COLORS } from "@/lib/colors";

export default function NewCategoryDialog({ open, onOpenChange }) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [nameUrdu, setNameUrdu] = useState("");
  const [color, setColor] = useState("#64748b");
  const [saving, setSaving] = useState(false);
  const [existing, setExisting] = useState([]);

  useEffect(() => {
    if (open) db.Category.list("-created_date", 100).then(setExisting).catch(() => {});
  }, [open]);

  const handleSubmit = async () => {
    if (!name.trim()) { toast({ title: "Error", description: "Enter a name", variant: "destructive" }); return; }
    const catName = name.trim().toUpperCase();
    if (existing.some((c) => c.name === catName) || ["LACE", "DAHGA", "PEARL"].includes(catName)) {
      toast({ title: "Error", description: "This category already exists", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await db.Category.create({ name: catName, name_urdu: nameUrdu.trim() || name.trim(), color, sort_order: existing.length });
      toast({ title: "Category created", description: nameUrdu || name });
      setName(""); setNameUrdu(""); setColor("#64748b");
      onOpenChange(false);
    } catch (e) { toast({ title: "Error", variant: "destructive" }); }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>{t("dashboard.newCategory")}</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label className="mb-1.5 block">{t("dashboard.categoryName")}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً RIBBON" dir="ltr" />
          </div>
          <div>
            <Label className="mb-1.5 block">{t("dashboard.categoryNameUrdu")}</Label>
            <Input value={nameUrdu} onChange={(e) => setNameUrdu(e.target.value)} placeholder="e.g. Ribbon" />
          </div>
          <div>
            <Label className="mb-1.5 block">{t("dashboard.color")}</Label>
            <div className="flex flex-wrap gap-2 items-center">
              {BACKGROUND_COLORS.map((c) => (
                <button key={c.hex} type="button" onClick={() => setColor(c.hex)}
                  className={`w-8 h-8 rounded-lg border-2 transition-all ${color === c.hex ? "border-slate-900 scale-110" : "border-slate-200"}`}
                  style={{ backgroundColor: c.hex }} />
              ))}
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-8 h-8 rounded-lg border-2 border-slate-200 cursor-pointer" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving}>{saving ? "..." : t("common.confirm")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}