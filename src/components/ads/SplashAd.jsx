import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Gem, X } from "lucide-react";
import { base44 } from "@/api/base44Client";

const SESSION_KEY = "splash_ad_shown";

export default function SplashAd() {
  const [show, setShow] = useState(false);
  const [ad, setAd] = useState(null);

  useEffect(() => {
    let alive = true;
    if (sessionStorage.getItem(SESSION_KEY)) return;
    (async () => {
      try {
        const res = await base44.functions.invoke("getSplashAd", {});
        if (!alive || !res.data?.show || !res.data.ad) return;
        sessionStorage.setItem(SESSION_KEY, "1");
        setAd(res.data.ad);
        setShow(true);
        const dur = (res.data.duration_sec || 4) * 1000;
        setTimeout(() => { if (alive) setShow(false); }, dur);
      } catch {}
    })();
    return () => { alive = false; };
  }, []);

  const dismiss = () => setShow(false);

  return (
    <AnimatePresence>
      {show && ad && (
        <motion.div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          onClick={dismiss}
        >
          {ad.media_type === "video" ? (
            <video src={ad.media_url} autoPlay muted loop playsInline className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <img src={ad.media_url} alt="" className="absolute inset-0 w-full h-full object-cover" />
          )}
          {ad.bg_overlay && ad.bg_overlay !== "none" && <div className="absolute inset-0" style={{ background: ad.bg_overlay }} />}

          {/* Logo at top */}
          <motion.div
            className="absolute top-[12%] flex flex-col items-center"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-glow mb-2">
              <Gem size={30} className="text-primary-foreground" />
            </div>
          </motion.div>

          {/* Ad text at bottom */}
          <motion.div
            className="absolute bottom-[15%] left-0 right-0 px-8 flex flex-col items-center text-center"
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.7 }}
          >
            {ad.title && <h1 className="text-white font-display font-bold text-2xl drop-shadow-lg leading-tight">{ad.title}</h1>}
            {ad.subtitle && <p className="text-white/90 text-base mt-2 drop-shadow leading-snug">{ad.subtitle}</p>}
            {ad.cta_text && <span className="mt-4 bg-white/95 text-foreground text-sm font-bold px-5 py-2 rounded-full">{ad.cta_text}</span>}
          </motion.div>

          <button onClick={dismiss} className="absolute top-4 right-4 bg-white/20 text-white rounded-full p-2 active:scale-90 transition-transform">
            <X size={18} />
          </button>
          <p className="absolute bottom-2 text-white/50 text-xs">Tap to skip</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}