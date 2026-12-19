import { getColorBg, getContrastTextColor } from "@/lib/colors";

export default function PeshawarColorCell({ color, quantity, onToggle, bgColor, textColor }) {
  const qty = Number(quantity) || 0;
  const hasQty = qty > 0;
  const bg = bgColor || getColorBg(color);
  const textCol = textColor || getContrastTextColor(bg);
  return (
    <button
      onClick={onToggle}
      className={`flex items-center justify-between rounded-lg px-3 py-3 text-sm font-bold transition-all ${hasQty ? "ring-2 ring-emerald-500" : "opacity-50"}`}
      style={{ backgroundColor: bg || "#f8fafc", color: textCol }}
    >
      <span className="truncate">{color}</span>
      <span className="text-xs font-bold tabular-nums shrink-0 ml-2 px-1.5 py-0.5 rounded" style={{ opacity: hasQty ? 1 : 0.4 }}>
        {hasQty ? qty : "0"}
      </span>
    </button>
  );
}