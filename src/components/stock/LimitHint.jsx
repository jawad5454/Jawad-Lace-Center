import { useEffect, useRef } from "react";

// Compact, always-visible limit reference shown under each colour name.
// Default: locked (read-only reference) in every view mode.
// Owner unlocks editing by triple-clicking; typing a value auto-advances to
// the next colour's limit cell after a short delay (just like quantity entry),
// and Enter advances instantly.
// `editing` is controlled by the parent (see useLimitEdit) so advancing can jump colours.
export default function LimitHint({ color, limit, qty, onChange, textColor, structureLocked = false, editing = false, onOpenEdit, onEnterEdit, onCloseEdit }) {
  const lim = Number(limit) || 0;
  const q = Number(qty) || 0;
  const clicksRef = useRef(0);
  const timerRef = useRef(null);
  const advancingRef = useRef(false);
  const autoTimerRef = useRef(null);

  // Auto-advance after typing — mirrors the quantity entry flow.
  const advanceNow = () => {
    if (autoTimerRef.current) { clearTimeout(autoTimerRef.current); autoTimerRef.current = null; }
    advancingRef.current = true;
    onEnterEdit?.(color);
  };

  useEffect(() => () => { if (autoTimerRef.current) clearTimeout(autoTimerRef.current); }, []);

  let hint = "";
  let hintColor = "";
  if (lim > 0) {
    if (q >= lim) { hint = `✓ ${q}/${lim}`; hintColor = "#16a34a"; }
    else { hint = `${q}/${lim} · ${lim - q}`; hintColor = "#d97706"; }
  }

  const handleTripleClick = (e) => {
    e.stopPropagation();
    if (structureLocked) return;
    clicksRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => { clicksRef.current = 0; }, 450);
    if (clicksRef.current >= 3) {
      clicksRef.current = 0;
      onOpenEdit?.(color);
    }
  };

  // Owner, editing unlocked.
  if (editing && !structureLocked) {
    return (
      <div className="flex items-center justify-center gap-1.5 flex-wrap">
        <label className="flex items-center gap-1 text-[10px] font-bold" style={{ color: textColor }}>
          Limit
          <input
            ref={(el) => { if (el) el.focus(); }}
            type="number"
            min="0"
            inputMode="numeric"
            value={lim || ""}
            onChange={(e) => {
              onChange?.(e.target.value);
              if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
              autoTimerRef.current = setTimeout(advanceNow, 800);
            }}
            onBlur={() => { if (advancingRef.current) { advancingRef.current = false; return; } if (autoTimerRef.current) { clearTimeout(autoTimerRef.current); autoTimerRef.current = null; } onCloseEdit?.(); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); advanceNow(); } }}
            placeholder="–"
            className="w-10 text-center border rounded-md px-1 py-0.5 text-[11px] font-semibold focus:outline-none focus:border-slate-900 bg-white/80 text-slate-700 tabular-nums"
          />
        </label>
        {hint && <span className="text-[10px] font-bold" style={{ color: hintColor }}>{hint}</span>}
      </div>
    );
  }

  // Locked reference (default in every view mode).
  if (!lim && structureLocked) return null;
  return (
    <button
      type="button"
      onClick={handleTripleClick}
      className="flex items-center justify-center gap-1.5 active:opacity-80 select-none"
      style={{ color: textColor }}
    >
      <span className="text-[10px] font-bold opacity-70">{lim ? `Limit ${lim}` : "Limit –"}</span>
      {hint && <span className="text-[10px] font-bold" style={{ color: hintColor }}>{hint}</span>}
    </button>
  );
}