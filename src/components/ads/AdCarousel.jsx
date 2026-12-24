import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function AdCarousel({ placement, className = "", compact = false, onReady }) {
  const [ads, setAds] = useState([]);
  const [current, setCurrent] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await base44.entities.Advertisement.filter(
          { is_active: true, placement: { $in: [placement, "both"] } },
          { sort: "sort_order", limit: 20 }
        );
        if (alive) { setAds(res.items || []); if (onReady) onReady((res.items || []).length); }
      } catch {}
      if (alive) setLoading(false);
    })();
    const unsub = base44.entities.Advertisement.subscribe((ev) => {
      setAds((prev) => {
        let next;
        if (ev.type === "create") next = [...prev, ev.data];
        else if (ev.type === "update") next = prev.map((a) => (a.id === ev.data.id ? ev.data : a));
        else if (ev.type === "delete") next = prev.filter((a) => a.id !== ev.data.id);
        else next = prev;
        return next
          .filter((a) => a.is_active && [placement, "both"].includes(a.placement))
          .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
      });
    });
    return () => { alive = false; unsub(); };
  }, [placement]);

  useEffect(() => {
    if (ads.length <= 1) return;
    const dur = (ads[current]?.duration_sec || 5) * 1000;
    const t = setTimeout(() => setCurrent((c) => (c + 1) % ads.length), dur);
    return () => clearTimeout(t);
  }, [current, ads]);

  const go = useCallback((dir) => setCurrent((c) => (c + dir + ads.length) % ads.length), [ads.length]);

  if (loading || ads.length === 0) return null;

  const ad = ads[current];

  // Compact mode — short text-only strip (after ad auto-shrinks)
  if (compact) {
    return (
      <div className={cn("relative w-full overflow-hidden bg-gradient-to-r from-primary to-primary/80", className)} style={{ height: "48px" }}>
        <AnimatePresence mode="wait">
          <motion.div
            key={ad.id}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0 flex items-center justify-center gap-2 px-4"
          >
            {ad.title && <span className="text-white font-heading font-bold text-sm truncate drop-shadow">{ad.title}</span>}
            {ad.subtitle && <span className="text-white/85 text-xs truncate hidden sm:inline">· {ad.subtitle}</span>}
            {ad.cta_text && ad.cta_url && (
              <a href={ad.cta_url} target="_blank" rel="noopener noreferrer" className="ml-2 bg-white/95 text-foreground text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 active:scale-95">
                {ad.cta_text}
              </a>
            )}
          </motion.div>
        </AnimatePresence>
        {ads.length > 1 && (
          <div className="absolute bottom-1 right-2 flex gap-0.5">
            {ads.map((_, i) => (
              <button key={i} onClick={() => setCurrent(i)} className={`h-1 rounded-full transition-all ${i === current ? "w-3 bg-white" : "w-1 bg-white/40"}`} />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Full mode — media + text
  const posClass = { top: "justify-start pt-4", center: "justify-center", bottom: "justify-end pb-4" }[ad.text_position || "bottom"];

  return (
    <div className={cn("relative w-full overflow-hidden rounded-2xl shadow-card", className)} style={{ aspectRatio: "16/9" }}>
      <AnimatePresence mode="wait">
        <motion.div key={ad.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} className="absolute inset-0">
          {ad.media_type === "video" ? (
            <video src={ad.media_url} autoPlay muted loop playsInline className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <img src={ad.media_url} alt={ad.title || ""} className="absolute inset-0 w-full h-full object-cover" />
          )}
          {ad.bg_overlay && ad.bg_overlay !== "none" && <div className="absolute inset-0" style={{ background: ad.bg_overlay }} />}
          <div className={`absolute inset-0 flex flex-col px-5 ${posClass}`}>
            {ad.title && <h3 className="text-white font-display font-bold text-base sm:text-xl drop-shadow-lg leading-tight">{ad.title}</h3>}
            {ad.subtitle && <p className="text-white/90 text-xs sm:text-sm mt-1 drop-shadow leading-snug max-w-[90%]">{ad.subtitle}</p>}
            {ad.cta_text && (
              <a href={ad.cta_url || "#"} onClick={(e) => !ad.cta_url && e.preventDefault()} className="inline-flex items-center mt-2 bg-white/95 text-foreground text-[11px] font-bold px-3 py-1.5 rounded-full self-start active:scale-95 transition-transform">
                {ad.cta_text}
              </a>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
      {ads.length > 1 && (
        <>
          <button onClick={() => go(-1)} className="absolute left-1.5 top-1/2 -translate-y-1/2 bg-black/30 text-white rounded-full p-1 active:scale-90 transition-transform"><ChevronLeft size={14} /></button>
          <button onClick={() => go(1)} className="absolute right-1.5 top-1/2 -translate-y-1/2 bg-black/30 text-white rounded-full p-1 active:scale-90 transition-transform"><ChevronRight size={14} /></button>
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
            {ads.map((_, i) => <button key={i} onClick={() => setCurrent(i)} className={`h-1.5 rounded-full transition-all ${i === current ? "w-4 bg-white" : "w-1.5 bg-white/50"}`} />)}
          </div>
        </>
      )}
    </div>
  );
}