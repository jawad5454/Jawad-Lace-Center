import { useEffect, useRef } from "react";
import { getColorBg, getContrastTextColor } from "@/lib/colors";
import LimitHint from "@/components/stock/LimitHint";


export default function Color3DCarousel({ colors, quantities, limits, colorBgColors, colorTextColors, highlightedColor, locked, slideIndex, onSlideIndexChange, onQuantityChange, onLimitChange, onResetAdvance, onAdvance, onClear, onLongPressColor, itemName, itemPrice, totalAmount, totalQty, onNextItem, onPrevItem, structureLocked = false, limitEdit = null }) {
  const inputRef = useRef(null);
  const lpTimerRef = useRef(null);
  const color = colors[slideIndex];

  useEffect(() => {
    // Don't auto-open the keyboard on touch devices — it shifts the whole page up/down.
    if (color && window.matchMedia?.("(pointer: fine)").matches) { inputRef.current?.focus(); inputRef.current?.select(); }
  }, [slideIndex, color]);

  if (!color) return null;
  const qty = Number(quantities[color]) || 0;

  return (
    <div className="mb-4 select-none overflow-hidden"
      onTouchStart={() => { lpTimerRef.current = setTimeout(() => onLongPressColor?.(color), 450); }}
      onTouchMove={() => { if (lpTimerRef.current) { clearTimeout(lpTimerRef.current); lpTimerRef.current = null; } }}
      onTouchEnd={() => { if (lpTimerRef.current) { clearTimeout(lpTimerRef.current); lpTimerRef.current = null; } }}>
      <div style={{ perspective: "1100px" }}>
        <div className="relative" style={{ height: "300px", transformStyle: "preserve-3d" }}>
          {colors.map((c, i) => {
            const offset = i - slideIndex;
            const abs = Math.abs(offset);
            if (abs > 2) return null;
            const isActive = i === slideIndex;
            const cBg = colorBgColors[c] || getColorBg(c);
            const cText = colorTextColors[c] || getContrastTextColor(cBg);
            return (
              <div key={c}
                style={{
                  transform: `translateX(-50%) rotateY(${offset * 32}deg) translateX(${offset * 32}%) translateZ(${-abs * 170}px) scale(${isActive ? 1 : 0.74})`,
                  opacity: abs === 0 ? 1 : abs === 1 ? 0.8 : 0.35,
                  transition: "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease",
                  left: "50%", width: "min(300px, 84vw)", height: "260px",
                  marginLeft: "calc(min(300px, 84vw) / -2)",
                  backgroundColor: cBg, color: cText,
                  transformStyle: "preserve-3d",
                  pointerEvents: isActive ? "auto" : "none",
                }}
                className="absolute top-0 rounded-3xl shadow-premium flex flex-col items-center justify-center px-4"
              >
                <span className="text-[11px] opacity-60 tabular-nums">{i + 1} / {colors.length}</span>
                {isActive && itemName && (
                  <div className="flex items-center justify-center gap-1.5 w-full px-2">
                    {onPrevItem && <button type="button" onClick={onPrevItem} className="text-sm font-bold opacity-70 active:scale-90 transition shrink-0" style={{ color: cText }}>‹</button>}
                    <span className="text-[11px] opacity-70 text-center truncate" style={{ color: cText }}>{itemName}</span>
                    {onNextItem && <button type="button" onClick={onNextItem} className="text-sm font-bold opacity-70 active:scale-90 transition shrink-0" style={{ color: cText }}>›</button>}
                  </div>
                )}
                {isActive && itemPrice != null && (
                  <span className="text-[10px] opacity-60 text-center tabular-nums" style={{ color: cText }}>{totalQty || 0} × {itemPrice} = {totalAmount || 0}</span>
                )}
                <span className="text-3xl font-bold mt-1 text-center">{c}</span>
                {isActive && (
                  <div className="mt-1 flex justify-center">
                    <LimitHint color={c} limit={limits[c]} qty={Number(quantities[c]) || 0} onChange={(val) => onLimitChange(c, val)} textColor={cText} structureLocked={structureLocked} editing={limitEdit?.editingFor(c)} onOpenEdit={limitEdit?.openEdit} onEnterEdit={limitEdit?.enterEdit} onCloseEdit={limitEdit?.closeEdit} />
                  </div>
                )}
                {isActive ? (
                  <>
                    <input ref={inputRef} type="number" min="0"
                      value={qty > 0 ? quantities[color] : ""}
                      onChange={(e) => { onQuantityChange(color, e.target.value); onResetAdvance(); }}
                      onKeyDown={(e) => { if (e.key === "Enter") onAdvance(); }}
                      placeholder="" readOnly={locked}
                      className="mt-4 w-28 text-center text-5xl font-bold rounded-2xl py-3 focus:outline-none bg-white/90 text-slate-900 tabular-nums" />
                  </>
                ) : (
                  <span className="mt-4 text-4xl font-bold opacity-50 tabular-nums">{Number(quantities[c]) || 0}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex items-center justify-center gap-3 mt-3">
        <button onClick={() => slideIndex > 0 && onSlideIndexChange(slideIndex - 1)} disabled={slideIndex === 0} className="w-9 h-9 rounded-full bg-white border border-slate-200 text-slate-600 active:scale-90 transition disabled:opacity-30">‹</button>
        <span className="text-xs text-slate-400 tabular-nums">{slideIndex + 1} / {colors.length}</span>
        <button onClick={() => slideIndex < colors.length - 1 && onSlideIndexChange(slideIndex + 1)} disabled={slideIndex === colors.length - 1} className="w-9 h-9 rounded-full bg-white border border-slate-200 text-slate-600 active:scale-90 transition disabled:opacity-30">›</button>
      </div>
    </div>
  );
}