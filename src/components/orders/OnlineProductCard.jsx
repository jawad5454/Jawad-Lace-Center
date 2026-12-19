import { useState } from "react";
import { Palette, Check } from "lucide-react";
import { customerPrices } from "@/lib/orderHelpers";
import OnlineColourPicker from "@/components/orders/OnlineColourPicker";

export default function OnlineProductCard({ item, priceType, lines, onQuantityChange }) {
  const [open, setOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const price = customerPrices(item)[priceType];
  const qty = lines.reduce((sum, line) => sum + line.qty, 0);
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex flex-col h-full w-full text-left overflow-hidden rounded-2xl border border-border bg-card shadow-card focus-visible:ring-2 focus-visible:ring-ring">
        <div className="aspect-square w-full bg-muted relative overflow-hidden">
          {item.image_url && !imgError ? <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" loading="lazy" onError={() => setImgError(true)} /> : <div className="flex h-full items-center justify-center text-4xl font-heading text-muted-foreground">{item.name?.charAt(0)}</div>}
          {qty > 0 && <span className="absolute top-2 right-2 flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-2 py-1 text-xs font-semibold"><Check size={12} />{qty}</span>}
        </div>
        <div className="p-3 flex flex-col flex-1 w-full gap-1">
          <p className="text-xs text-muted-foreground">{item.category}</p>
          <h2 className="font-semibold text-sm text-foreground leading-relaxed break-words">{item.name}</h2>
          <p className="text-base font-bold text-primary tabular-nums mt-auto pt-2">Rs {price.toLocaleString()}</p>
          <span className="flex items-center justify-center gap-1.5 w-full rounded-lg bg-secondary text-secondary-foreground py-2.5 mt-2 text-xs font-semibold"><Palette size={15} />رنگ اور مقدار · Choose</span>
        </div>
      </button>
      <OnlineColourPicker item={item} open={open} onOpenChange={setOpen} lines={lines} onQuantityChange={onQuantityChange} priceType={priceType} />
    </>
  );
}