import { useRef } from "react";
import { Minus, Plus, Eraser } from "lucide-react";
import { getColorBg, getContrastTextColor } from "@/lib/colors";
import LimitHint from "@/components/stock/LimitHint";

function hintFor(qty, lim) {
  if (lim > 0) {
    if (qty >= lim) return { text: `✓ ${qty}/${lim}`, color: "#16a34a" };
    return { text: `${qty}/${lim} · ${lim - qty}`, color: "#d97706" };
  }
  if (qty > 0) return { text: `${qty}`, color: "" };
  return { text: "", color: "" };
}

export default function ColorTableView({ colors, quantities, limits, colorBgColors, colorTextColors, highlightedColor, locked, focusedIndex, colorSteps, defaultStep, onQuantityChange, onLimitChange, registerRef, onFocusIndex, onResetAdvance, onEnter, onClear, onLongPressColor, structureLocked = false, limitEdit = null }) {
  const safeFocused = focusedIndex >= 0 && focusedIndex < colors.length ? focusedIndex : 0;
  const focusedColor = colors[safeFocused];
  const lpTimerRef = useRef(null);
  const longPressHandlers = (color) => ({
    onTouchStart: () => { lpTimerRef.current = setTimeout(() => onLongPressColor?.(color), 450); },
    onTouchEnd: () => { if (lpTimerRef.current) { clearTimeout(lpTimerRef.current); lpTimerRef.current = null; } },
    onTouchMove: () => { if (lpTimerRef.current) { clearTimeout(lpTimerRef.current); lpTimerRef.current = null; } },
    onContextMenu: (e) => { e.preventDefault(); onLongPressColor?.(color); },
  });
  const restColors = colors.map((c, i) => ({ color: c, idx: i })).filter(({ idx }) => idx !== safeFocused);

  const stepFor = (color) => Number(colorSteps?.[color]) || Number(defaultStep) || 1;

  const adjust = (color, delta) => {
    const current = Number(quantities[color]) || 0;
    onQuantityChange(color, String(Math.max(0, current + delta)));
    onResetAdvance();
  };

  if (!focusedColor) {
    return <div className="text-center text-slate-400 text-sm py-10">No colors</div>;
  }

  const bg = colorBgColors[focusedColor] || getColorBg(focusedColor);
  const textCol = colorTextColors[focusedColor] || getContrastTextColor(bg);
  const qty = Number(quantities[focusedColor]) || 0;
  const step = stepFor(focusedColor);

  return (
    <div className="space-y-2">
      {/* Focused color card */}
      <div {...longPressHandlers(focusedColor)} className={`rounded-2xl overflow-hidden border-2 ${highlightedColor === focusedColor ? "border-pink-500" : "border-slate-900/80"}`} style={{ backgroundColor: bg || "#f8fafc" }}>
        <div className="flex items-stretch">
          <button type="button" onClick={() => adjust(focusedColor, -step)} className="w-16 flex flex-col items-center justify-center shrink-0 active:bg-black/15 transition-colors" style={{ color: textCol }}>
            <Minus size={24} />
            <span className="text-[10px] font-bold tabular-nums mt-0.5">{step}</span>
          </button>
          <div className="flex-1 py-3.5 text-center min-w-0">
            <p className="text-2xl font-bold truncate px-2 text-center" style={{ color: textCol }}>{focusedColor}</p>
            <input ref={(el) => registerRef(safeFocused, el)} type="number" min="0" value={qty > 0 ? qty : ""}
              onChange={(e) => { onQuantityChange(focusedColor, e.target.value); onResetAdvance(); }}
              onFocus={() => onFocusIndex(safeFocused)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onEnter(safeFocused); } }}
              placeholder="0" readOnly={locked}
              className={`w-24 text-center text-3xl font-bold border-2 border-black/10 rounded-xl px-2 py-1 focus:outline-none focus:border-slate-900 bg-white tabular-nums text-slate-900 ${locked ? "bg-slate-100 cursor-pointer" : ""}`} />
            <div className="flex flex-col items-center gap-1.5 mt-2">
              <LimitHint color={focusedColor} limit={limits[focusedColor]} qty={qty} onChange={(val) => onLimitChange(focusedColor, val)} textColor={textCol} structureLocked={structureLocked} editing={limitEdit?.editingFor(focusedColor)} onOpenEdit={limitEdit?.openEdit} onEnterEdit={limitEdit?.enterEdit} onCloseEdit={limitEdit?.closeEdit} />
              {onClear && qty > 0 && <button type="button" onClick={() => onClear(focusedColor)} className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-md bg-black/10" style={{ color: textCol }}><Eraser size={11} />0</button>}
            </div>
          </div>
          <button type="button" onClick={() => adjust(focusedColor, step)} className="w-16 flex flex-col items-center justify-center shrink-0 active:bg-black/15 transition-colors" style={{ color: textCol }}>
            <Plus size={24} />
            <span className="text-[10px] font-bold tabular-nums mt-0.5">{step}</span>
          </button>
        </div>
      </div>

      {/* Remaining colors list (line by line) */}
      <div className="space-y-1.5">
        {restColors.map(({ color, idx }) => {
          const rbg = colorBgColors[color] || getColorBg(color);
          const rtext = colorTextColors[color] || getContrastTextColor(rbg);
          const rqty = Number(quantities[color]) || 0;
          const rlim = Number(limits[color]) || 0;
          const rstep = stepFor(color);
          const rhint = hintFor(rqty, rlim);
          return (
            <div key={color} {...longPressHandlers(color)} className={`flex items-stretch rounded-xl overflow-hidden border ${color === highlightedColor ? "border-pink-500" : "border-black/5"}`} style={{ backgroundColor: rbg || "#f8fafc" }}>
              <button type="button" onClick={() => adjust(color, -rstep)} className="w-12 flex items-center justify-center shrink-0 active:bg-black/15 transition-colors" style={{ color: rtext }}>
                <Minus size={16} />
              </button>
              <button type="button" onClick={() => onFocusIndex(idx)} className="flex-1 flex flex-col items-center justify-center px-2 py-2 min-w-0">
                <span className="font-bold text-lg truncate w-full text-center" style={{ color: rtext }}>{color}</span>
                {rhint.text && <span className="text-[11px] font-bold tabular-nums mt-0.5" style={{ color: rhint.color || rtext, opacity: rhint.color ? 1 : 0.8 }}>{rhint.text}</span>}
              </button>
              <button type="button" onClick={() => adjust(color, rstep)} className="w-12 flex items-center justify-center shrink-0 active:bg-black/15 transition-colors" style={{ color: rtext }}>
                <Plus size={16} />
              </button>
            </div>
          );
        })}
        {restColors.length === 0 && <p className="text-center text-slate-400 text-xs py-3">Last color — advance to next item</p>}
      </div>
    </div>
  );
}