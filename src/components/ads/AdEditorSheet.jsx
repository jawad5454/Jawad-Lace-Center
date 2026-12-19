import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { Upload, Loader2, Check, X, Link2, Image as ImageIcon, Eye, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import BottomSheetSelect from "@/components/ui/BottomSheetSelect";

const OVERLAY_PRESETS = [
  { label: "Dark", value: "linear-gradient(180deg, rgba(20,26,51,0.15), rgba(20,26,51,0.75))" },
  { label: "Purple", value: "linear-gradient(180deg, rgba(76,29,149,0.1), rgba(76,29,149,0.7))" },
  { label: "Teal", value: "linear-gradient(180deg, rgba(13,148,136,0.1), rgba(13,148,136,0.65))" },
  { label: "Amber", value: "linear-gradient(180deg, rgba(217,119,6,0.1), rgba(217,119,6,0.6))" },
  { label: "Black", value: "linear-gradient(180deg, rgba(0,0,0,0.1), rgba(0,0,0,0.7))" },
  { label: "None", value: "none" },
];

const PLACEMENTS = [
  { value: "dashboard", label: "Dashboard" },
  { value: "online_order", label: "Online Order Page" },
  { value: "both", label: "Both Pages" },
  { value: "splash", label: "App Opening (Splash)" },
];

const TEXT_POSITIONS = [
  { value: "top", label: "Top" },
  { value: "center", label: "Center" },
  { value: "bottom", label: "Bottom" },
];

function AdPreview({ form }) {
  const posClass = { top: "justify-start pt-3", center: "justify-center", bottom: "justify-end pb-3" }[form.text_position || "bottom"];
  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-border" style={{ aspectRatio: "16/9" }}>
      {form.media_url ? (
        form.media_type === "video" ? (
          <video src={form.media_url} autoPlay muted loop playsInline className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <img src={form.media_url} alt="" className="absolute inset-0 w-full h-full object-cover" />
        )
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-muted">
          <ImageIcon size={32} className="text-muted-foreground/40" />
        </div>
      )}
      {form.bg_overlay && form.bg_overlay !== "none" && <div className="absolute inset-0" style={{ background: form.bg_overlay }} />}
      <div className={`absolute inset-0 flex flex-col px-4 ${posClass}`}>
        {form.title && <h3 className="text-white font-display font-bold text-sm drop-shadow leading-tight">{form.title}</h3>}
        {form.subtitle && <p className="text-white/90 text-xs mt-0.5 drop-shadow leading-snug">{form.subtitle}</p>}
        {form.cta_text && <span className="inline-flex items-center mt-1.5 bg-white/95 text-foreground text-[10px] font-bold px-2.5 py-1 rounded-full self-start">{form.cta_text}</span>}
      </div>
    </div>
  );
}

export default function AdEditorSheet({ open, ad, onClose, onSaved }) {
  const { toast } = useToast();
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const isEditing = !!ad?.id;
  const [form, setForm] = useState(() => ({
    title: ad?.title || "",
    subtitle: ad?.subtitle || "",
    cta_text: ad?.cta_text || "",
    cta_url: ad?.cta_url || "",
    media_type: ad?.media_type || "image",
    media_url: ad?.media_url || "",
    placement: ad?.placement || "both",
    is_active: ad?.is_active ?? true,
    sort_order: ad?.sort_order || 0,
    bg_overlay: ad?.bg_overlay || OVERLAY_PRESETS[0].value,
    text_position: ad?.text_position || "bottom",
    duration_sec: ad?.duration_sec || 5,
  }));

  if (!open) return null;

  const handleUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      const isVideo = file.type.startsWith("video/");
      setForm((f) => ({ ...f, media_url: file_url, media_type: isVideo ? "video" : "image" }));
    } catch (e) {
      toast({ title: "Upload failed", description: String(e.message || e), variant: "destructive" });
    }
    setUploading(false);
  };

  const suggestText = async () => {
    if (!form.media_url) return;
    setSuggesting(true);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: "Analyze this product photo for a lace, dahga, or pearl wholesale business in Peshawar, Pakistan. Suggest advertisement text: title (catchy headline, max 35 chars), subtitle (descriptive caption, max 70 chars), cta_text (short call-to-action button, max 15 chars). Use English and/or Roman Urdu natural for a Pakistani fabric trade audience. Return JSON.",
        file_urls: [form.media_url],
        response_json_schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            subtitle: { type: "string" },
            cta_text: { type: "string" },
          },
        },
      });
      setForm((f) => ({ ...f, title: result.title || f.title, subtitle: result.subtitle || f.subtitle, cta_text: result.cta_text || f.cta_text }));
      toast({ title: "Text suggested from photo", duration: 1500 });
    } catch (e) {
      toast({ title: "Could not analyze photo", variant: "destructive" });
    }
    setSuggesting(false);
  };

  const handleSave = async () => {
    if (!form.title.trim()) { toast({ title: "Enter a title", variant: "destructive" }); return; }
    if (!form.media_url) { toast({ title: "Upload a photo or video first", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const data = {
        title: form.title,
        subtitle: form.subtitle || "",
        cta_text: form.cta_text || "",
        cta_url: form.cta_url || "",
        media_type: form.media_type,
        media_url: form.media_url,
        placement: form.placement,
        is_active: form.is_active,
        sort_order: Number(form.sort_order) || 0,
        bg_overlay: form.bg_overlay,
        text_position: form.text_position,
        duration_sec: Number(form.duration_sec) || 5,
      };
      if (isEditing) await base44.entities.Advertisement.update(ad.id, data);
      else await base44.entities.Advertisement.create(data);
      toast({ title: "Ad saved", duration: 1500 });
      onSaved();
    } catch (e) {
      toast({ title: "Save failed", description: String(e.message || e), variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ type: "spring", damping: 30, stiffness: 300 }}
        className="relative w-full sm:max-w-lg bg-card rounded-t-3xl sm:rounded-3xl border border-border p-5 max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="w-10 h-1 bg-border rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading font-semibold text-foreground">{isEditing ? "Edit Ad" : "Create New Ad"}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-secondary"><X size={16} /></button>
        </div>

        {/* Live preview */}
        <div className="mb-4">
          <p className="text-xs font-semibold text-muted-foreground mb-1.5 flex items-center gap-1"><Eye size={12} /> Live Preview</p>
          <AdPreview form={form} />
        </div>

        {/* Media upload */}
        <div className="mb-3">
          <label className="text-xs font-semibold text-muted-foreground">Photo or Video (stored publicly)</label>
          <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0])} />
          <button onClick={() => fileRef.current?.click()} disabled={uploading}
            className="mt-1 w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-secondary py-3 text-sm font-medium text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors disabled:opacity-50">
            {uploading ? <><Loader2 size={16} className="animate-spin" /> Uploading…</> : <><Upload size={16} /> {form.media_url ? "Replace Media" : "Upload Photo or Video"}</>}
          </button>
          {form.media_url && form.media_type === "image" && (
            <button onClick={suggestText} disabled={suggesting} className="mt-2 w-full flex items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/5 py-2.5 text-sm font-medium text-primary hover:bg-primary/10 transition-colors disabled:opacity-50">
              {suggesting ? <><Loader2 size={14} className="animate-spin" /> Analyzing photo…</> : <><Sparkles size={14} /> Auto-Generate Text from Photo</>}
            </button>
          )}
        </div>

        {/* Title */}
        <div className="mb-3">
          <label className="text-xs font-semibold text-muted-foreground">Title (Headline)</label>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. New Lace Collection"
            className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
        </div>

        {/* Subtitle */}
        <div className="mb-3">
          <label className="text-xs font-semibold text-muted-foreground">Subtitle (Caption)</label>
          <textarea value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} rows={2} placeholder="Short description…"
            className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
        </div>

        {/* CTA */}
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <label className="text-xs font-semibold text-muted-foreground">CTA Button Text</label>
            <input value={form.cta_text} onChange={(e) => setForm({ ...form, cta_text: e.target.value })} placeholder="e.g. Order Now"
              className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground">CTA Link URL</label>
            <input value={form.cta_url} onChange={(e) => setForm({ ...form, cta_url: e.target.value })} placeholder="https://…"
              className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
          </div>
        </div>

        {/* Placement */}
        <div className="mb-3">
          <label className="text-xs font-semibold text-muted-foreground">Show On</label>
          <BottomSheetSelect value={form.placement} onChange={(v) => setForm({ ...form, placement: v })} label="Placement" options={PLACEMENTS} className="mt-1" />
        </div>

        {/* Text position + overlay */}
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <label className="text-xs font-semibold text-muted-foreground">Text Position</label>
            <BottomSheetSelect value={form.text_position} onChange={(v) => setForm({ ...form, text_position: v })} label="Position" options={TEXT_POSITIONS} className="mt-1" />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground">Duration (sec)</label>
            <input type="number" min={2} max={30} value={form.duration_sec} onChange={(e) => setForm({ ...form, duration_sec: Number(e.target.value) || 5 })}
              className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary" />
          </div>
        </div>

        {/* Overlay presets */}
        <div className="mb-4">
          <label className="text-xs font-semibold text-muted-foreground">Background Overlay</label>
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {OVERLAY_PRESETS.map((p) => (
              <button key={p.label} onClick={() => setForm({ ...form, bg_overlay: p.value })}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${form.bg_overlay === p.value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary text-muted-foreground"}`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Active toggle */}
        <label className="flex items-center gap-2 mb-4 cursor-pointer">
          <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="w-4 h-4 accent-primary" />
          <span className="text-sm text-foreground">Active (showing on selected pages)</span>
        </label>

        {/* Save */}
        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground">Cancel</button>
          <button onClick={handleSave} disabled={saving || uploading} className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-1.5">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Save Ad
          </button>
        </div>
      </motion.div>
    </div>
  );
}