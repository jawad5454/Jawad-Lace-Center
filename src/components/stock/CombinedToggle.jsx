import { Layers } from "lucide-react";

/**
 * Small pill that turns the "all shops combined total" option on or off.
 * Only shown while All Branches mode is active.
 */
export default function CombinedToggle({ on, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      title="Sab shops ka jama total"
      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-bold transition-colors shrink-0 ${on ? "bg-primary text-primary-foreground border-primary" : "bg-white text-slate-500 border-slate-200"}`}
    >
      <Layers size={13} />
      <span>Total · کل</span>
      <span className={`relative w-7 h-4 rounded-full transition-colors ${on ? "bg-white/35" : "bg-slate-200"}`}>
        <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-all ${on ? "left-3.5" : "left-0.5"}`} />
      </span>
    </button>
  );
}