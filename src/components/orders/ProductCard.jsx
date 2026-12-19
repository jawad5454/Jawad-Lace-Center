import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Minus, Check, ChevronDown } from "lucide-react";
import { getColorsForCategory, getColorBg } from "@/lib/colors";
import { customerPrices } from "@/lib/orderHelpers";

function Placeholder({ name }) {
  const letter = (name || "?").trim().charAt(0).toUpperCase();
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600">
      <span className="text-3xl font-bold text-white/90 font-heading">{letter}</span>
    </div>
  );
}

// Price is automatic: retail by default, wholesale once the order total
// qualifies (handled by the parent via priceType). Manual override removed to
// match the online / new-order pricing behaviour.
export default function ProductCard({ item, priceType = "retail", onAdd }) {
  const [open, setOpen] = useState(false);
  const [color, setColor] = useState("");
  const [qty, setQty] = useState(1);
  const price = customerPrices(item)[priceType] || 0;

  const colors = useMemo(() => {
    const itemColors = Object.keys(item.color_quantities || {}).filter((c) => c);
    const catColors = getColorsForCategory(item.category);
    const all = [...itemColors, ...catColors, ...(item.custom_colors || [])]
      .filter((c, i, arr) => arr.indexOf(c) === i)
      .filter((c) => !(item.removed_colors || []).includes(c));
    const qtyMap = item.color_quantities || {};
    const withStock = all.filter((c) => (Number(qtyMap[c]) || 0) > 0);
    const without = all.filter((c) => !(Number(qtyMap[c]) > 0));
    return [...withStock, ...without];
  }, [item]);

  const activeColor = color || colors[0] || "";

  const handleAdd = () => {
    if (!activeColor || qty <= 0) return;
    onAdd(item, activeColor, qty);
    setOpen(false);
    setQty(1);
  };

  const handleColorTap = (c) => {
    setColor(c);
    onAdd(item, c, 1);
  };

  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-card">
      <button onClick={() => setOpen(!open)} className="w-full text-left active:scale-[0.98] transition-transform">
        <div className="aspect-square w-full bg-muted overflow-hidden">
          {item.image_url
            ? <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" loading="lazy" />
            : <Placeholder name={item.name} />}
        </div>
        <div className="p-2.5">
          <p className="text-sm font-semibold text-foreground truncate">{item.name}</p>
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-primary tabular-nums">Rs {(price || 0).toLocaleString()}</p>
            <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
              {colors.length} colors
              <ChevronDown size={11} className={`transition-transform ${open ? "rotate-180" : ""}`} />
            </span>
          </div>
        </div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-slate-100"
          >
            <div className="p-2.5 space-y-2.5 bg-secondary">
              <p className="text-[10px] text-muted-foreground font-medium">Tap color to add 1 instantly · فوری شامل کرنے کے لیے رنگ پر ٹیپ کریں</p>
              {colors.length > 0 && (
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto no-scrollbar">
                  {colors.map((c) => {
                    const bg = getColorBg(c) || "#e2e8f0";
                    const selected = activeColor === c;
                    const stock = Number(item.color_quantities?.[c]) || 0;
                    return (
                      <button
                        key={c}
                        onClick={() => handleColorTap(c)}
                        title={c}
                        className={`relative w-7 h-7 rounded-full border-2 transition-all active:scale-90 ${selected ? "border-slate-900 scale-110" : "border-white"}`}
                        style={{ backgroundColor: bg }}
                      >
                        {stock > 0 && (
                          <span className="absolute -top-1 -right-1 bg-emerald-500 text-white text-[8px] w-3.5 h-3.5 rounded-full flex items-center justify-center leading-none">{stock}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 flex-1">
                  <button onClick={() => setQty(Math.max(1, qty - 1))} className="w-8 h-8 rounded-lg bg-card border border-border flex items-center justify-center active:scale-90 transition-transform"><Minus size={14} /></button>
                  <input type="number" min="1" value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} className="w-12 text-center border border-border rounded-lg py-1 text-sm tabular-nums bg-card" dir="ltr" />
                  <button onClick={() => setQty(qty + 1)} className="w-8 h-8 rounded-lg bg-card border border-border flex items-center justify-center active:scale-90 transition-transform"><Plus size={14} /></button>
                </div>
                <button onClick={handleAdd} className="flex-1 flex items-center justify-center gap-1 bg-primary text-primary-foreground rounded-lg py-1.5 text-sm font-bold active:scale-95 transition-transform">
                  <Check size={14} /> Add ×{qty}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}