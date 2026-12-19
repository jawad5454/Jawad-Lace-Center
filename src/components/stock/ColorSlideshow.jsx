import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { getColorBg, getContrastTextColor } from "@/lib/colors";
import LimitHint from "@/components/stock/LimitHint";


export default function ColorSlideshow({ colors, quantities, limits, colorBgColors, colorTextColors, highlightedColor, locked, onToggleLock, slideIndex, onSlideIndexChange, onQuantityChange, onLimitChange, onResetAdvance, onAdvance, itemName, onNextItem, onPrevItem, isPeshawar, onClear, onLongPressColor, structureLocked = false, limitEdit = null, itemPrice, totalQty, totalAmount }) {
  const inputRef = useRef(null);
  const lpTimerRef = useRef(null);
  const color = colors[slideIndex];

  useEffect(() => {
    if (color) { inputRef.current?.focus(); inputRef.current?.select(); }
  }, [slideIndex, color]);

  if (!color) return null;
  const bg = colorBgColors[color] || getColorBg(color);
  const textCol = colorTextColors[color] || getContrastTextColor(bg);
  const checkColor = getContrastTextColor(textCol);
  const qty = Number(quantities[color]) || 0;
  const highlighted = highlightedColor === color;

  return (
    <div className={`rounded-2xl border-2 p-6 mb-4 transition-all ${highlighted ? "border-pink-500 ring-4 ring-pink-400/50" : "border-slate-200"}`} style={{ backgroundColor: bg || "#ffffff" }}
      onTouchStart={() => { lpTimerRef.current = setTimeout(() => onLongPressColor?.(color), 450); }}
      onTouchMove={() => { if (lpTimerRef.current) { clearTimeout(lpTimerRef.current); lpTimerRef.current = null; } }}
      onTouchEnd={() => { if (lpTimerRef.current) { clearTimeout(lpTimerRef.current); lpTimerRef.current = null; } }}>
      <div className="flex items-center justify-between mb-2">
        {onClear ? (
          <button type="button" onClick={() => qty > 0 && onClear(color)}
            className="w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors"
            style={{ borderColor: textCol, backgroundColor: qty > 0 ? textCol : "transparent", color: checkColor }} title="Clear to 0">
            {qty > 0 && <Check size={14} />}
          </button>
        ) : <span />}
        <span className="text-sm font-medium text-slate-400 tabular-nums">{slideIndex + 1} / {colors.length}</span>
      </div>
      {itemName && (
        <div className="flex items-center justify-center gap-2 mb-1">
          {onPrevItem && (
            <button type="button" onClick={onPrevItem} className="text-lg font-bold opacity-70 active:scale-90 transition shrink-0" style={{ color: textCol }}>‹</button>
          )}
          <span className="text-xs font-medium opacity-80 truncate" style={{ color: textCol }}>{itemName}</span>
          {onNextItem && (
            <button type="button" onClick={onNextItem} className="text-lg font-bold opacity-70 active:scale-90 transition shrink-0" style={{ color: textCol }}>›</button>
          )}
        </div>
      )}
      {itemPrice != null && (
        <p className="text-[10px] text-center opacity-60 mb-1 tabular-nums" style={{ color: textCol }}>{totalQty || 0} × {itemPrice} = {totalAmount || 0}</p>
      )}
      <div className="text-center mb-4">
        <p className="text-3xl font-bold text-center" style={{ color: textCol }}>{color}</p>
        <div className="mt-2 flex justify-center">
          <LimitHint color={color} limit={limits[color]} qty={qty} onChange={(val) => onLimitChange(color, val)} textColor={textCol} structureLocked={structureLocked} editing={limitEdit?.editingFor(color)} onOpenEdit={limitEdit?.openEdit} onEnterEdit={limitEdit?.enterEdit} onCloseEdit={limitEdit?.closeEdit} />
        </div>
      </div>
      {isPeshawar ? (
        <button onClick={() => { onQuantityChange(color, qty > 0 ? "0" : "1"); onResetAdvance(); }}
          className={`w-full text-center text-2xl font-bold border-2 rounded-2xl py-5 mb-4 transition-colors ${qty > 0 ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-slate-300 bg-white text-slate-400"}`}>
          {qty > 0 ? "✓" : "○"}
        </button>
      ) : (
        <input ref={inputRef} type="number" min="0" value={Number(quantities[color]) > 0 ? quantities[color] : ""}
          onChange={(e) => { onQuantityChange(color, e.target.value); onResetAdvance(); }}
          onKeyDown={(e) => { if (e.key === "Enter") onAdvance(); }}
          placeholder="" readOnly={locked} className={`w-full text-center text-5xl font-bold border-2 border-slate-300 rounded-2xl py-5 mb-4 focus:outline-none focus:border-slate-900 bg-white tabular-nums ${locked ? "bg-slate-100 cursor-pointer" : ""}`} />
      )}
      <div className="mb-6" />
      <div className="flex justify-center gap-1 flex-wrap">
        {colors.map((_, i) => (
          <button key={i} onClick={() => onSlideIndexChange(i)} className={`h-1.5 rounded-full transition-all ${i === slideIndex ? "w-6 bg-slate-900" : "w-1.5 bg-slate-300 hover:bg-slate-400"}`} />
        ))}
      </div>
    </div>
  );
}