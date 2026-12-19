import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

/**
 * Auto-scrolling marquee of stock items (images + name + price) shown
 * directly below the manual AdCarousel. Items are duplicated so the scroll
 * loops seamlessly. Pauses on hover/hold for tapping a card.
 *
 * Props:
 *   items     — stock items (must have image_url; name, category, retail_price)
 *   linkBase  — "/item" (dashboard, logged-in) or null (online order, no link)
 */
export default function StockShowcaseStrip({ items, linkBase = null, className = "" }) {
  const showcase = (items || []).filter((i) => i.image_url).slice(0, 30);
  if (showcase.length === 0) return null;

  const loop = [...showcase, ...showcase];
  const duration = Math.max(25, showcase.length * 3);

  return (
    <div className={cn("overflow-hidden no-scrollbar select-none", className)}>
      <div
        className="flex gap-3 animate-marquee"
        style={{ width: "max-content", "--marquee-duration": `${duration}s` }}
      >
        {loop.map((item, idx) => {
          const price = item.retail_price || item.wholesale_price || 0;
          const CardInner = (
            <div className="w-[132px] shrink-0 rounded-2xl overflow-hidden border border-border bg-card shadow-card active:scale-[0.97] transition-transform">
              <div className="aspect-square bg-secondary overflow-hidden">
                <img
                  src={item.image_url}
                  alt={item.name || ""}
                  loading="lazy"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    const box = e.currentTarget.parentElement;
                    box.innerHTML = `<div class="w-full h-full flex items-center justify-center text-2xl font-bold text-muted-foreground">${(item.name || "?").charAt(0)}</div>`;
                  }}
                />
              </div>
              <div className="p-2 space-y-0.5">
                <p className="text-xs font-semibold text-foreground leading-tight line-clamp-1" dir="auto">{item.name}</p>
                {item.category && (
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-medium leading-tight">{item.category}</p>
                )}
                {price > 0 && (
                  <p className="text-xs font-bold text-primary tabular-nums leading-tight">Rs {price.toLocaleString()}</p>
                )}
              </div>
            </div>
          );

          return linkBase ? (
            <Link key={`${item.id}-${idx}`} to={`${linkBase}/${item.id}`} className="block">
              {CardInner}
            </Link>
          ) : (
            <div key={`${item.id}-${idx}`} className="block">
              {CardInner}
            </div>
          );
        })}
      </div>
    </div>
  );
}