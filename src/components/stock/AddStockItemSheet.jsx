import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Search } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export default function AddStockItemSheet({ open, onOpenChange, onAdd, existingKeys = [] }) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setLoading(true);
      base44.entities.StockItem.filter({}, "sort_order", 500).then((raw) => {
        const data = Array.isArray(raw) ? raw : (raw && raw.items) || [];
        setItems(data);
        setLoading(false);
      }).catch(() => setLoading(false));
    }
  }, [open]);

  const filtered = query ? items.filter((i) => i.name?.toLowerCase().includes(query.toLowerCase())) : items;

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) setQuery(""); onOpenChange(v); }}>
      <SheetContent side="bottom" className="max-h-[75vh] flex flex-col">
        <SheetHeader>
          <SheetTitle>Add Item from Stock</SheetTitle>
        </SheetHeader>
        <div className="px-4 pb-4 flex-1 overflow-y-auto">
          <div className="relative mb-3">
            <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search items..." className="w-full bg-white border border-slate-200 rounded-xl py-2.5 pr-10 pl-3 text-sm focus:outline-none focus:border-slate-900" autoFocus />
          </div>
          <div className="space-y-1.5">
            {filtered.map((item) => (
              <button key={item.id} onClick={() => { onAdd({ key: `manual_${item.id}_${Date.now()}`, name: item.name, qty: 1, price: item.price || 0, total_amount: item.price || 0, itemId: item.id, manual: true }); setQuery(""); onOpenChange(false); }} className="w-full flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3 text-left active:scale-[0.99] transition-all">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                  <p className="text-xs text-slate-400">{item.category} · {item.total_quantity || 0} in stock</p>
                </div>
                <span className="text-sm font-bold tabular-nums text-slate-700 shrink-0">Rs {(item.price || 0).toLocaleString()}</span>
              </button>
            ))}
            {filtered.length === 0 && !loading && <p className="text-center text-slate-400 text-sm py-6">No items found</p>}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}