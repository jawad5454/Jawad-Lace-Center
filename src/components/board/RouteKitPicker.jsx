import { Label } from "@/components/ui/label";
import { ROUTE_KIT } from "@/lib/board/presets";

const chip = (active) =>
  `rounded-xl border px-3 py-2 text-xs font-semibold transition ${
    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"
  }`;

export default function RouteKitPicker({ active, onPick }) {
  const current = ROUTE_KIT.find((k) => k.key === active);

  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
      <Label className="mb-1.5 block text-xs font-bold text-amber-900">
        راستے کا کٹ — piece چنیں، پرنٹ کریں اور وہیں لگا دیں
      </Label>
      <div className="flex flex-wrap gap-2">
        {ROUTE_KIT.map((piece) => (
          <button key={piece.key} type="button" onClick={() => onPick(piece)} className={chip(active === piece.key)}>
            {piece.label}
          </button>
        ))}
      </div>
      {current && (
        <p className="mt-3 text-[11px] leading-relaxed text-amber-900">
          <span className="font-bold">کہاں لگائیں:</span> {current.where}
        </p>
      )}
    </div>
  );
}