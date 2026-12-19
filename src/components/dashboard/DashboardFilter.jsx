import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { getColorsForCategory, getColorBg, getContrastTextColor } from "@/lib/colors";

export default function DashboardFilter({ open, onOpenChange, items }) {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  const results = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return items.filter((i) => {
      if (i.name?.toLowerCase().includes(q)) return true;
      const colors = [...getColorsForCategory(i.category), ...(i.custom_colors || [])];
      return colors.some((c) => c.toLowerCase().includes(q));
    }).slice(0, 30);
  }, [items, query]);

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) setQuery(""); onOpenChange(v); }}>
      <SheetContent side="bottom" className="max-h-[75vh] flex flex-col">
        <SheetHeader>
          <SheetTitle>Search Items & Colors</SheetTitle>
        </SheetHeader>
        <div className="px-4 pb-4 flex-1 overflow-y-auto">
          <div className="relative mb-3">
            <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Item name or color..." className="w-full bg-white border border-slate-200 rounded-xl py-2.5 pr-10 pl-3 text-sm focus:outline-none focus:border-slate-900" autoFocus />
          </div>
          {query && results.length === 0 && <p className="text-center text-slate-400 text-sm py-6">No results</p>}
          <div className="space-y-1.5">
            {results.map((item) => {
              const colors = [...getColorsForCategory(item.category), ...(item.custom_colors || [])];
              const matchingColors = colors.filter((c) => c.toLowerCase().includes(query.toLowerCase()));
              return (
                <button key={item.id} onClick={() => { navigate(`/item/${item.id}`); onOpenChange(false); setQuery(""); }} className="w-full flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3 text-left active:scale-[0.99] transition-all">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                    <p className="text-xs text-slate-400">{item.category} · {item.total_quantity || 0} qty</p>
                  </div>
                  {matchingColors.length > 0 && (
                    <div className="flex gap-1 shrink-0">
                      {matchingColors.slice(0, 3).map((c) => {
                        const bg = item.color_bg_colors?.[c] || getColorBg(c) || "#f1f5f9";
                        return <span key={c} className="text-[10px] font-bold px-1.5 py-0.5 rounded" style={{ backgroundColor: bg, color: getContrastTextColor(bg) }}>{c}</span>;
                      })}
                    </div>
                  )}
                  <span className="text-sm font-bold tabular-nums text-emerald-600 shrink-0">Rs {(item.total_amount || 0).toLocaleString()}</span>
                </button>
              );
            })}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}