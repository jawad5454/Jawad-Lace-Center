import { Label } from "@/components/ui/label";

/** Board ke controls ka ek hi tarah ka slider (RTL mein bhi LTR chalta hai). */
export default function ControlSlider({ label, value, min, max, suffix = "", onChange, disabled }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <Label className="text-xs">{label}</Label>
        <span className="text-xs font-semibold tabular-nums">
          {value}
          {suffix}
        </span>
      </div>
      <div dir="ltr" className="mt-1">
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          disabled={disabled}
          className="h-2 w-full accent-primary disabled:opacity-40"
        />
      </div>
    </div>
  );
}