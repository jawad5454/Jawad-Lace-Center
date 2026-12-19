import { Minus, Plus } from "lucide-react";
import { getColorBg } from "@/lib/colors";

export default function OnlineQuantityRow({ color, item, qty, onChange }) {
  const value = Number(qty) || 0;
  const change = (next) => onChange(Math.max(0, Math.floor(Number(next) || 0)));
  return (
    <div className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${value > 0 ? "border-primary/40 bg-accent" : "border-border bg-card"}`}>
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="h-8 w-8 shrink-0 rounded-lg border border-border" style={{ backgroundColor: item?.color_bg_colors?.[color] || getColorBg(color) || "transparent" }} />
        <span className="text-sm font-semibold text-foreground break-words">{color}</span>
      </div>
      <div className="flex shrink-0 items-center overflow-hidden rounded-lg border border-input bg-background" dir="ltr">
        <button type="button" aria-label={`Decrease ${color}`} disabled={!value} onClick={() => change(value - 1)} className="h-11 w-10 flex items-center justify-center text-foreground disabled:opacity-30"><Minus size={16} /></button>
        <input aria-label={`${color} quantity`} type="text" inputMode="numeric" pattern="[0-9]*" value={qty ?? ""} placeholder="0" onFocus={(e) => e.target.select()} onChange={(e) => { if (/^\d*$/.test(e.target.value)) change(e.target.value); }} className="h-11 w-14 bg-transparent text-center text-base font-semibold tabular-nums outline-none focus:bg-accent" />
        <button type="button" aria-label={`Increase ${color}`} onClick={() => change(value + 1)} className="h-11 w-10 flex items-center justify-center text-primary"><Plus size={16} /></button>
      </div>
    </div>
  );
}