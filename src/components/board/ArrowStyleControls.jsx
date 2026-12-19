import { Label } from "@/components/ui/label";
import { BOARD_ARROWS } from "@/lib/board/presets";
import ControlSlider from "@/components/board/ControlSlider";

const chip = (active) =>
  `rounded-xl border px-3 py-2 text-xs font-semibold transition ${
    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"
  }`;

/** Teer ka rukh + 360° ghumav + 3D gaherai/ubhaar. */
export default function ArrowStyleControls({ data, onPatch }) {
  const off = data.arrow === "none";
  const reader = data.arrow === "reader";

  return (
    <div>
      <Label className="mb-1.5 block text-xs">نشان (تیر)</Label>
      <div className="flex flex-wrap gap-2">
        {BOARD_ARROWS.map((a) => (
          <button
            key={a.key}
            type="button"
            onClick={() =>
              onPatch({
                arrow: a.key,
                arrow_angle: 0,
                arrow_out: a.key === "reader" ? Math.max(35, Number(data.arrow_out) || 55) : 0,
              })
            }
            className={chip(data.arrow === a.key)}
          >
            {a.label}
          </button>
        ))}
      </div>

      <div className="mt-3 space-y-3">
        <ControlSlider
          label="تیر گھمائیں (0–360°)"
          value={Number(data.arrow_angle) || 0}
          min={0}
          max={359}
          suffix="°"
          disabled={off}
          onChange={(v) => onPatch({ arrow_angle: v })}
        />
        <ControlSlider
          label="3D گہرائی (موٹائی)"
          value={Number(data.arrow_depth ?? 12)}
          min={0}
          max={30}
          disabled={off}
          onChange={(v) => onPatch({ arrow_depth: v })}
        />
        <ControlSlider
          label="کاغذ سے باہر ابھار"
          value={Number(data.arrow_pop ?? 18)}
          min={0}
          max={60}
          suffix="°"
          disabled={off}
          onChange={(v) => onPatch({ arrow_pop: v })}
        />
        <ControlSlider
          label="پڑھنے والے کی طرف جھکاؤ"
          value={Number(data.arrow_out ?? 0)}
          min={0}
          max={80}
          suffix="°"
          disabled={!reader}
          onChange={(v) => onPatch({ arrow_out: v })}
        />
      </div>

      <p className="mt-2 text-[10px] text-muted-foreground">
        گہرائی بڑھائیں تو تیر موٹا 3D بلاک لگے گا، ابھار بڑھائیں تو کاغذ سے باہر نکلا ہوا (اصل جیسا)۔
      </p>
      <p className="mt-1 text-[10px] text-muted-foreground">
        "پڑھنے والے کی طرف" = تیر کاغذ سے باہر نکل کر سامنے کھڑے شخص ہی کی طرف اشارہ کرتا ہے؛ جھکاؤ بڑھائیں تو اُس کی طرف اور ابھرے گا۔
      </p>
      <p className="mt-1 text-[10px] text-muted-foreground">
        تیر گاہک کے سامنے والے رخ کے مطابق ہے: "دائیں" کا مطلب گاہک کا دایاں ہاتھ (مشرق سے چلتے ہوئے = جنوب)
      </p>
    </div>
  );
}