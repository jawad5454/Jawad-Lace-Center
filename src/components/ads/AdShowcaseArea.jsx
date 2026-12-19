import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import AdCarousel from "@/components/ads/AdCarousel";
import StockShowcaseStrip from "@/components/ads/StockShowcaseStrip";

/**
 * Combined ad + stock showcase area.
 * Manual ads play full-size (media + text) for a few seconds, then
 * auto-shrink to a compact text-only strip. The stock showcase marquee
 * then fills the freed space below.
 */
export default function AdShowcaseArea({ placement, items, linkBase = null, className = "" }) {
  const [compact, setCompact] = useState(false);
  const [hasAds, setHasAds] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setCompact(true), 6000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className={className}>
      <motion.div
        animate={compact ? { height: 48 } : { height: "auto" }}
        transition={{ duration: 0.6, ease: "easeInOut" }}
        style={{ overflow: "hidden" }}
      >
        <AdCarousel placement={placement} compact={compact} onReady={(n) => setHasAds(n > 0)} />
      </motion.div>
      {compact && <StockShowcaseStrip items={items} linkBase={linkBase} className="py-2" />}
    </div>
  );
}