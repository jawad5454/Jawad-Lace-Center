import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import ControlSlider from "@/components/board/ControlSlider";

/** Gahak ko kheenchne wale asraat: laser beam, qadmon ka path, urgency, offer seal. */
export default function PullControls({ data, onPatch }) {
  const urgency = !!data.urgency_on;
  const offer = !!data.offer_on;

  return (
    <div className="space-y-3">
      <Label className="block text-xs">گاہک کو کھینچنے والے اثرات</Label>

      <ControlSlider
        label="لیزر بیم / چمک"
        value={Number(data.beam ?? 0)}
        min={0}
        max={100}
        onChange={(v) => onPatch({ beam: v })}
      />
      <ControlSlider
        label="لیزر کی سمت (360°)"
        value={Number(data.beam_angle ?? 0)}
        min={0}
        max={360}
        suffix="°"
        disabled={!Number(data.beam)}
        onChange={(v) => onPatch({ beam_angle: v })}
      />
      <ControlSlider
        label="لیزر کی لمبائی"
        value={Number(data.beam_length ?? 100)}
        min={40}
        max={220}
        suffix="%"
        disabled={!Number(data.beam)}
        onChange={(v) => onPatch({ beam_length: v })}
      />

      <ControlSlider
        label="قدموں کے نشان (راہنمائی)"
        value={Number(data.footsteps ?? 0)}
        min={0}
        max={12}
        onChange={(v) => onPatch({ footsteps: v })}
      />
      <ControlSlider
        label="قدموں کی سمت (360°)"
        value={Number(data.trail_angle ?? 0)}
        min={0}
        max={360}
        suffix="°"
        disabled={!Number(data.footsteps)}
        onChange={(v) => onPatch({ trail_angle: v })}
      />

      <div className="space-y-2 rounded-xl border border-border/60 p-3">
        <div className="flex items-center justify-between">
          <Label className="text-xs">ہنگامی سطر (urgency)</Label>
          <Switch checked={urgency} onCheckedChange={(v) => onPatch({ urgency_on: v })} />
        </div>
        {urgency && (
          <Input
            dir="rtl"
            className="text-right text-xs"
            value={data.urgency_text || ""}
            onChange={(e) => onPatch({ urgency_text: e.target.value })}
            placeholder="پرانی جگہ بند — اب صرف نئی دکان پر"
          />
        )}
        {urgency && (
          <>
            <ControlSlider
              label="پٹی کا زاویہ (360°)"
              value={Number(data.ribbon_angle ?? 358)}
              min={0}
              max={360}
              suffix="°"
              onChange={(v) => onPatch({ ribbon_angle: v })}
            />
            <ControlSlider
              label="پٹی کا سائز"
              value={Number(data.ribbon_scale ?? 100)}
              min={60}
              max={150}
              suffix="%"
              onChange={(v) => onPatch({ ribbon_scale: v })}
            />
            <div className="flex gap-2">
              {[["top", "اوپر"], ["bottom", "نیچے"]].map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => onPatch({ ribbon_place: v })}
                  className={`flex-1 rounded-lg border px-2 py-1 text-[11px] ${
                    (data.ribbon_place || "top") === v
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border/60 text-muted-foreground"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="space-y-2 rounded-xl border border-border/60 p-3">
        <div className="flex items-center justify-between">
          <Label className="text-xs">آفر بیج (seal)</Label>
          <Switch checked={offer} onCheckedChange={(v) => onPatch({ offer_on: v })} />
        </div>
        {offer && (
          <>
            <Input
              dir="rtl"
              className="text-right text-xs"
              value={data.offer_text || ""}
              onChange={(e) => onPatch({ offer_text: e.target.value })}
              placeholder="یہ پرچہ دکھائیں / 5% رعایت"
            />
            <p className="text-[10px] text-muted-foreground">دو سطروں کے لیے / کا نشان لگائیں</p>
            <ControlSlider
              label="بیج کا زاویہ (360°)"
              value={Number(data.seal_angle ?? 350)}
              min={0}
              max={360}
              suffix="°"
              onChange={(v) => onPatch({ seal_angle: v })}
            />
            <ControlSlider
              label="بیج کا سائز"
              value={Number(data.seal_scale ?? 100)}
              min={60}
              max={160}
              suffix="%"
              onChange={(v) => onPatch({ seal_scale: v })}
            />
          </>
        )}
      </div>

      <p className="text-[10px] text-muted-foreground">
        لیزر بیم اور قدم گاہک کی نگاہ کو نئی دکان کی طرف کھینچتے ہیں؛ urgency دبانے اور offer بیج چھوٹا سا وعدہ بناتے ہیں۔
      </p>
    </div>
  );
}