import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { getColorsForCategory } from "@/lib/colors";
import { customerPrices } from "@/lib/orderHelpers";
import OnlineQuantityRow from "@/components/orders/OnlineQuantityRow";

export default function OnlineColourPicker({ item, open, onOpenChange, lines, onQuantityChange, priceType }) {
  const [search, setSearch] = useState("");
  // Identical list, ordering, custom names and removals to the Branch No 1 item detail.
  const colors = [...new Set([...getColorsForCategory(item.category), ...(item.custom_colors || [])])].filter((c) => !(item.removed_colors || []).includes(c));
  const visible = colors.filter((c) => c.toLowerCase().includes(search.trim().toLowerCase()));
  const quantities = Object.fromEntries(lines.map((line) => [line.color, line.qty]));
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const price = customerPrices(item)[priceType];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-lg max-h-[90dvh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl">
        <DialogHeader className="p-5 pb-3 pr-12 text-left border-b border-border">
          <DialogTitle className="font-heading leading-relaxed">{item.name}</DialogTitle>
          <p className="text-sm text-muted-foreground">Rs {price.toLocaleString()} / unit · {priceType === "retail" ? "پرچون" : "تھوک"}</p>
          <p className="text-sm text-muted-foreground" dir="rtl">ہر رنگ کے سامنے مقدار لکھیں یا + دبائیں — کارٹ میں خود شامل ہو جائے گا۔</p>
        </DialogHeader>
        <div className="px-4 py-3"><input aria-label="Search colours" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="رنگ تلاش کریں · Search colours" className="w-full rounded-xl border border-input bg-background px-3 py-3 text-base outline-none focus:ring-2 focus:ring-ring" /></div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 space-y-2">
          {visible.map((color) => <OnlineQuantityRow key={color} color={color} item={item} qty={quantities[color]} onChange={(qty) => onQuantityChange(item, color, qty)} />)}
          {!visible.length && <p className="py-8 text-center text-sm text-muted-foreground">کوئی رنگ نہیں ملا · No colours found</p>}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-border bg-card p-4">
          <div><p className="text-xs text-muted-foreground">{lines.length} colours · {count} units</p><p className="text-lg font-bold text-primary tabular-nums">Rs {(count * price).toLocaleString()}</p></div>
          <Button onClick={() => onOpenChange(false)} className="h-12 px-6 rounded-xl">Done · مکمل</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}