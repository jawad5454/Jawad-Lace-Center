import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function DarkhwastFields({ matter, form, onChange }) {
  const set = (key, value) => onChange(key, value);
  const setExtra = (key, value) => onChange("extra", { ...(form.extra || {}), [key]: value });

  return (
    <div className="space-y-3.5">
      <div>
        <Label className="text-xs">Jis daftar / idare ko likhna hai</Label>
        <Input value={form.authority} onChange={(e) => set("authority", e.target.value)} placeholder="misal: Deputy Commissioner, Khyber" />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <Label className="text-xs">Aapka naam</Label>
          <Input value={form.applicant_name} onChange={(e) => set("applicant_name", e.target.value)} placeholder="poora naam" />
        </div>
        <div>
          <Label className="text-xs">Phone</Label>
          <Input value={form.applicant_phone} onChange={(e) => set("applicant_phone", e.target.value)} placeholder="03xx…" inputMode="tel" />
        </div>
      </div>

      <div>
        <Label className="text-xs">Dukaan / makan ka pata</Label>
        <Input value={form.applicant_address} onChange={(e) => set("applicant_address", e.target.value)} placeholder="misal: Jamrud Bazaar, Khyber" />
      </div>

      {(matter.fields || []).map((f) => (
        <div key={f.key}>
          <Label className="text-xs">{f.label}</Label>
          <Input
            value={form.extra?.[f.key] || ""}
            onChange={(e) => setExtra(f.key, e.target.value)}
            placeholder={f.placeholder}
          />
        </div>
      ))}

      <div>
        <Label className="text-xs">Asal tafseel — kya hua, kab hua, kis ne kaha</Label>
        <Textarea
          rows={5}
          value={form.details}
          onChange={(e) => set("details", e.target.value)}
          placeholder="Apne alfaaz mein poori baat likhein…"
        />
      </div>

      <div>
        <Label className="text-xs">Aap kya chahte hain (har point alag line mein)</Label>
        <Textarea
          rows={4}
          value={form.requestsText}
          onChange={(e) => set("requestsText", e.target.value)}
          placeholder="misal: zameen ka record dikhaya jaye"
        />
      </div>
    </div>
  );
}