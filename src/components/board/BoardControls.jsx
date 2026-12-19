import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BOARD_SIZES, BOARD_THEMES } from "@/lib/board/presets";
import ArrowStyleControls from "@/components/board/ArrowStyleControls";
import PullControls from "@/components/board/PullControls";

const chip = (active) =>
  `rounded-xl border px-3 py-2 text-xs font-semibold transition ${
    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"
  }`;

function Field({ label, hint, ...props }) {
  return (
    <div>
      <Label className="mb-1.5 block text-xs">{label}</Label>
      <Input dir="rtl" className="text-right" {...props} />
      {hint && <p className="mt-1 text-[10px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default function BoardControls({ data, onPatch }) {
  const set = (key) => (e) => onPatch({ [key]: e.target.value });

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="دکان کا نام" value={data.shop} onChange={set("shop")} placeholder="جواد لیس سینٹر" />
        <Field label="فون نمبر" value={data.phone} onChange={set("phone")} placeholder="0300 1234567" />
        <Field
          label="بڑی سطر (نشان کے ساتھ)"
          value={data.headline}
          onChange={set("headline")}
          hint="یہی سطر سب سے بڑی چھپتی ہے"
        />
        <Field label="چھوٹی سطر" value={data.line} onChange={set("line")} placeholder="مہربانی فرما کر تشریف لائیں" />
        <Field label="پتہ" value={data.address} onChange={set("address")} placeholder="دکان نمبر، بازار، علاقہ" />
      </div>

      <ArrowStyleControls data={data} onPatch={onPatch} />
      <PullControls data={data} onPatch={onPatch} />

      <div>
        <Label className="mb-1.5 block text-xs">سائز</Label>
        <div className="flex flex-wrap gap-2">
          {BOARD_SIZES.map((s) => (
            <button key={s.key} type="button" onClick={() => onPatch({ size: s.key })} className={chip(data.size === s.key)}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label className="mb-1.5 block text-xs">رنگ</Label>
        <div className="flex flex-wrap gap-2">
          {BOARD_THEMES.map((t) => (
            <button key={t.key} type="button" onClick={() => onPatch({ theme: t.key })} className={chip(data.theme === t.key)}>
              <span
                className="mr-2 inline-block h-3 w-3 rounded-full align-middle"
                style={{ background: `linear-gradient(135deg, ${t.bg[0]}, ${t.accent})` }}
              />
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}