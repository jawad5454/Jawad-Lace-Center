import { useState } from "react";
import { motion } from "framer-motion";
import { X, Sparkles, Loader2, Check, Image as ImageIcon } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

const OVERLAY_BY_STYLE = {
  elegant: "linear-gradient(180deg, rgba(20,26,51,0.15), rgba(20,26,51,0.75))",
  bold: "linear-gradient(180deg, rgba(76,29,149,0.1), rgba(76,29,149,0.7))",
  minimal: "linear-gradient(180deg, rgba(255,255,255,0.05), rgba(255,255,255,0.35))",
  vibrant: "linear-gradient(180deg, rgba(217,119,6,0.1), rgba(217,119,6,0.6))",
};

export default function GenerateAdsDialog({ open, onClose, onApply }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [variants, setVariants] = useState([]);
  const [imgLoading, setImgLoading] = useState({});

  if (!open) return null;

  const generate = async () => {
    setLoading(true);
    setVariants([]);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `Generate 4 advertisement design variants for "Jawad Lace Center", a wholesale lace, dahga (trimming), and pearl business in Peshawar, Pakistan. Create visually distinct designs named: "elegant", "bold", "minimal", "vibrant". For each variant provide: title (catchy headline, max 35 chars), subtitle (descriptive caption, max 70 chars), cta_text (short call-to-action button, max 15 chars), text_position ("top", "center", or "bottom"), and image_prompt (a detailed prompt for an AI image generator showing the business's lace, dahga, or pearl products in that design style). Mix English and Roman Urdu where natural for a Pakistani fabric trade audience. Return JSON.`,
        response_json_schema: {
          type: "object",
          properties: {
            variants: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  subtitle: { type: "string" },
                  cta_text: { type: "string" },
                  text_position: { type: "string" },
                  image_prompt: { type: "string" },
                  design_name: { type: "string" },
                },
              },
            },
          },
        },
      });

      const generated = result.variants || [];
      setVariants(generated);

      // Generate images in parallel
      generated.forEach(async (v, i) => {
        setImgLoading((prev) => ({ ...prev, [i]: true }));
        try {
          const { url } = await base44.integrations.Core.GenerateImage({ prompt: v.image_prompt });
          setVariants((prev) => prev.map((p, idx) => (idx === i ? { ...p, media_url: url, media_type: "image" } : p)));
        } catch {}
        setImgLoading((prev) => ({ ...prev, [i]: false }));
      });
    } catch (e) {
      toast({ title: "Generation failed", description: String(e.message || e), variant: "destructive" });
    }
    setLoading(false);
  };

  const applyVariant = (v) => {
    const style = (v.design_name || "").toLowerCase();
    onApply({
      title: v.title,
      subtitle: v.subtitle,
      cta_text: v.cta_text,
      cta_url: "",
      media_type: v.media_type || "image",
      media_url: v.media_url || "",
      placement: "both",
      is_active: true,
      sort_order: 0,
      bg_overlay: OVERLAY_BY_STYLE[style] || OVERLAY_BY_STYLE.elegant,
      text_position: v.text_position || "bottom",
      duration_sec: 5,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ type: "spring", damping: 30, stiffness: 300 }}
        className="relative w-full sm:max-w-lg bg-card rounded-t-3xl sm:rounded-3xl border border-border p-5 max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="w-10 h-1 bg-border rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading font-semibold text-foreground flex items-center gap-1.5"><Sparkles size={16} className="text-primary" /> Auto-Generate Ads</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-secondary"><X size={16} /></button>
        </div>

        {variants.length === 0 && !loading && (
          <div className="text-center py-8">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
              <Sparkles size={28} className="text-primary" />
            </div>
            <p className="text-sm text-muted-foreground mb-4">Let the system create beautiful ad designs for you. It will generate text, pick colors, and create product images automatically.</p>
            <button onClick={generate} className="btn-cta rounded-xl px-6 py-3 text-sm font-bold flex items-center gap-2 mx-auto">
              <Sparkles size={16} /> Generate 4 Designs
            </button>
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 size={32} className="text-primary animate-spin mb-3" />
            <p className="text-sm text-muted-foreground">Creating beautiful designs…</p>
          </div>
        )}

        {variants.length > 0 && (
          <div className="space-y-3">
            {variants.map((v, i) => (
              <div key={i} className="rounded-2xl border border-border overflow-hidden">
                <div className="relative w-full" style={{ aspectRatio: "16/9" }}>
                  {v.media_url ? (
                    <img src={v.media_url} alt="" className="absolute inset-0 w-full h-full object-cover" />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-muted">
                      {imgLoading[i] ? <Loader2 size={24} className="text-muted-foreground animate-spin" /> : <ImageIcon size={24} className="text-muted-foreground/40" />}
                    </div>
                  )}
                  {v.bg_overlay && <div className="absolute inset-0" style={{ background: v.bg_overlay }} />}
                  <div className={`absolute inset-0 flex flex-col px-4 ${v.text_position === "top" ? "pt-3" : v.text_position === "center" ? "justify-center" : "pb-3"}`}>
                    {v.title && <h3 className="text-white font-display font-bold text-sm drop-shadow leading-tight">{v.title}</h3>}
                    {v.subtitle && <p className="text-white/90 text-xs mt-0.5 drop-shadow">{v.subtitle}</p>}
                    {v.cta_text && <span className="inline-flex items-center mt-1.5 bg-white/95 text-foreground text-[10px] font-bold px-2.5 py-1 rounded-full self-start">{v.cta_text}</span>}
                  </div>
                </div>
                <div className="p-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground capitalize">{v.design_name || `Design ${i + 1}`}</span>
                  <button onClick={() => applyVariant(v)} disabled={!v.media_url && imgLoading[i]}
                    className="flex items-center gap-1 bg-primary text-primary-foreground rounded-lg px-3 py-1.5 text-xs font-bold disabled:opacity-50">
                    <Check size={13} /> Use & Edit
                  </button>
                </div>
              </div>
            ))}
            <button onClick={generate} className="w-full py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
              Regenerate
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}