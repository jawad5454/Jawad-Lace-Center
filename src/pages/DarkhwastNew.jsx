import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Copy, Loader2, Printer, RefreshCw, Save, ShieldAlert, Sparkles } from "lucide-react";
import { db } from "@/lib/offlineDb";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { MATTER_TYPES, getMatterType } from "@/lib/darkhwast/matterTypes";
import { generateDraft } from "@/lib/darkhwast/draft";
import DarkhwastFields from "@/components/darkhwast/DarkhwastFields";
import DarkhwastAttachments from "@/components/darkhwast/DarkhwastAttachments";
import DarkhwastDoc, { printDarkhwast } from "@/components/darkhwast/DarkhwastDoc";

const LANGUAGES = [
  { key: "urdu", label: "اردو" },
  { key: "roman", label: "Roman Urdu" },
];

export default function DarkhwastNew() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [matterKey, setMatterKey] = useState("");
  const [form, setForm] = useState({
    authority: "",
    applicant_name: "",
    applicant_phone: "",
    applicant_address: "",
    details: "",
    requestsText: "",
    extra: {},
  });
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState("urdu");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  const matter = useMemo(() => getMatterType(matterKey), [matterKey]);

  // Pehle ki darkhwast se naam/phone/pata pehle se bhar dete hain.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await db.Darkhwast.list("-created_date", 5).catch(() => []);
      if (cancelled || !Array.isArray(list)) return;
      const last = list.find((r) => r.applicant_name || r.applicant_phone || r.applicant_address);
      setForm((prev) => ({
        ...prev,
        applicant_name: prev.applicant_name || last?.applicant_name || user?.full_name || "",
        applicant_phone: prev.applicant_phone || last?.applicant_phone || "",
        applicant_address: prev.applicant_address || last?.applicant_address || "",
      }));
    })();
    return () => { cancelled = true; };
  }, [user?.full_name]);

  const run = async (lang = language) => {
    setBusy(true);
    const result = await generateDraft({
      matter,
      authority: form.authority,
      applicantName: form.applicant_name,
      applicantPhone: form.applicant_phone,
      applicantAddress: form.applicant_address,
      details: form.details,
      requests: form.requestsText.split("\n"),
      extraDetails: (matter.fields || []).map((f) => ({ label: f.label, value: form.extra?.[f.key] })),
      language: lang,
      dateLabel: new Date().toLocaleDateString("en-GB"),
    });
    setBody(result.text);
    setBusy(false);
    if (result.source === "local") {
      toast({ title: "Draft tayyar ho gaya", description: "Internet na hone par sada format istemal hua.", duration: 3000 });
    }
  };

  useEffect(() => {
    if (step === 3 && !body && !busy) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const pick = (type) => {
    setMatterKey(type.key);
    setForm((prev) => ({
      ...prev,
      authority: prev.authority || type.authority || "",
      requestsText: type.requests.join("\n"),
      extra: {},
    }));
    setStep(2);
  };

  const toReview = () => {
    if (!form.details.trim()) {
      toast({ title: "Tafseel likhna zaroori hai", variant: "destructive", duration: 2500 });
      return;
    }
    const extraValues = (matter.fields || []).map((f) => form.extra?.[f.key]).filter((v) => String(v || "").trim());
    setTitle((prev) => prev || [matter.label, extraValues[0] || form.applicant_address].filter(Boolean).join(" — "));
    setStep(3);
  };

  const changeLanguage = (key) => {
    if (key === language) return;
    setLanguage(key);
    setBody("");
    run(key);
  };

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(body);
      toast({ title: "Matn copy ho gaya ✓", duration: 1200 });
    } catch (error) {
      toast({ title: "Copy nahi ho saka", variant: "destructive", duration: 2000 });
    }
  };

  const save = async () => {
    if (!body.trim()) return;
    setSaving(true);
    const record = await db.Darkhwast.create({
      title: title.trim() || matter.label,
      matter_type: matter.key,
      matter_label: matter.label,
      authority: form.authority.trim(),
      applicant_name: form.applicant_name.trim(),
      applicant_phone: form.applicant_phone.trim(),
      applicant_address: form.applicant_address.trim(),
      details: form.details.trim(),
      requests: form.requestsText.split("\n").map((r) => r.trim()).filter(Boolean),
      extra: form.extra || {},
      language,
      body,
      status: "draft",
      attachments,
      follow_ups: [],
    });
    setSaving(false);
    toast({ title: "Record mehfooz ho gaya ✓" });
    navigate(`/darkhwast/${record.id}`);
  };

  return (
    <div className="pb-4">
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={() => (step === 1 ? navigate("/darkhwast") : setStep(step - 1))}
          className="p-2 rounded-lg bg-muted text-foreground active:bg-muted/70 shrink-0"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="min-w-0">
          <h2 className="font-heading text-lg font-bold text-foreground truncate">Nayi Darkhwast · نئی درخواست</h2>
          <p className="text-[11px] text-muted-foreground">
            {step === 1 ? "1 · Maamla kya hai?" : step === 2 ? "2 · Sirf zaroori maloomat" : "3 · Draft, print aur save"}
          </p>
        </div>
      </div>

      {step === 1 && (
        <div className="grid grid-cols-2 gap-2.5">
          {MATTER_TYPES.map((type) => (
            <button
              key={type.key}
              onClick={() => pick(type)}
              className="bg-card border border-border rounded-2xl p-4 text-left active:scale-[0.98] transition-transform"
            >
              <p className="text-sm font-semibold text-foreground leading-snug">{type.label}</p>
              <p className="text-xs text-muted-foreground mt-1">{type.urdu}</p>
            </button>
          ))}
        </div>
      )}

      {step === 2 && (
        <>
          <div className="bg-muted/50 border border-border rounded-2xl px-3 py-2 mb-3">
            <p className="text-sm font-semibold text-foreground">{matter.label} · {matter.urdu}</p>
          </div>
          <DarkhwastFields
            matter={matter}
            form={form}
            onChange={(key, value) => setForm((prev) => ({ ...prev, [key]: value }))}
          />
          <div className="flex gap-2 mt-5">
            <Button variant="outline" className="flex-1" onClick={() => setStep(1)}>Peechay</Button>
            <Button className="flex-1" onClick={toReview}>
              <Sparkles size={15} /> <span className="mr-1">Draft banayein</span>
            </Button>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <div className="bg-card border border-border rounded-2xl p-4 space-y-3 mb-3">
            <div>
              <Label className="text-xs">Mauzoo (title)</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="misal: Red marking ki tasdeeq" />
            </div>
            <div>
              <Label className="text-xs">Zaban</Label>
              <div className="flex gap-1.5">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.key}
                    onClick={() => changeLanguage(l.key)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${language === l.key ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border"}`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-card border border-border rounded-2xl p-4 mb-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold text-foreground">Darkhwast ka matn</p>
              <button onClick={() => run()} disabled={busy} className="text-xs font-medium text-primary flex items-center gap-1 disabled:opacity-50">
                <RefreshCw size={13} /> Dobara banayein
              </button>
            </div>
            {busy ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground text-center">
                <Loader2 size={16} className="animate-spin shrink-0" />
                <span>Aapki maloomat se sahi format mein draft ban raha hai…</span>
              </div>
            ) : (
              <Textarea
                rows={16}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                dir={language === "roman" ? "ltr" : "rtl"}
                className={language === "roman" ? "text-sm leading-7" : "urdu-text text-sm leading-8"}
              />
            )}
          </div>

          <p className="text-[11px] text-muted-foreground mb-3 leading-relaxed flex gap-1.5">
            <ShieldAlert size={13} className="shrink-0 mt-0.5" />
            <span>Yeh matn aapki di hui maloomat se tayyar hua hai — koi qanooni mashwara nahi. Bhejne se pehle parh lein aur zaroorat ke mutabiq tabdeeli karein.</span>
          </p>

          <DarkhwastAttachments attachments={attachments} onChange={setAttachments} title="Documents (ikhtiyari)" />

          <div className="grid grid-cols-2 gap-2 mt-3">
            <Button variant="outline" onClick={copyText} disabled={!body}>
              <Copy size={15} /> <span className="mr-1">Copy</span>
            </Button>
            <Button variant="outline" onClick={printDarkhwast} disabled={!body}>
              <Printer size={15} /> <span className="mr-1">Print</span>
            </Button>
          </div>
          <Button className="w-full mt-2" onClick={save} disabled={saving || busy || !body.trim()}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            <span className="mr-1">Record mehfooz karein</span>
          </Button>

          <DarkhwastDoc text={body} language={language} />
        </>
      )}
    </div>
  );
}