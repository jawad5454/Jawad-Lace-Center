import { useState, useEffect, useMemo } from "react";
import { db } from "@/lib/offlineDb";
import { useBranch } from "@/lib/branchContext";
import { usePermissions } from "@/lib/roles";
import { useToast } from "@/components/ui/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { Tag, Search, Save, Percent, TrendingUp, Loader2, Eye, EyeOff } from "lucide-react";

// Price field map: key -> { label, field, urduLabel, adminOnly }
const PRICE_TYPES = [
  { key: "buying", label: "Buying", urdu: "خرید", field: "price", adminOnly: true },
  { key: "retail", label: "Retail", urdu: "پرچون", field: "retail_price", adminOnly: false },
  { key: "wholesale", label: "Wholesale", urdu: "تھوک", field: "wholesale_price", adminOnly: false },
];

export default function QuickPriceAdjust() {
  const { getBranchQuery, matchesBranch, selectedBranches } = useBranch();
  const { isAdmin } = usePermissions();
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeKey, setActiveKey] = useState("retail");
  const [search, setSearch] = useState("");
  const [edits, setEdits] = useState({}); // itemId -> new price value
  const [bulkPct, setBulkPct] = useState("");
  const [showBuying, setShowBuying] = useState(false); // staff can toggle to view buying price

  // Filter price types by role — buying price visible to admin always, staff on toggle
  const visibleTypes = useMemo(() => {
    if (isAdmin) return PRICE_TYPES;
    return PRICE_TYPES.filter((p) => !p.adminOnly || showBuying);
  }, [isAdmin, showBuying]);

  const activeType = PRICE_TYPES.find((p) => p.key === activeKey) || PRICE_TYPES[1];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    db.StockItem.filter(getBranchQuery(), "sort_order", 500).then((raw) => {
      if (cancelled) return;
      const data = Array.isArray(raw) ? raw : (raw && raw.items) || [];
      setItems(data.filter(matchesBranch));
      setLoading(false);
    }).catch(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedBranches]);

  const filtered = useMemo(() => {
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter((i) => (i.name || "").toLowerCase().includes(q) || (i.category || "").toLowerCase().includes(q));
  }, [items, search]);

  const getPrice = (item) => item[activeType.field] || 0;
  const getEdited = (item) => edits[item.id] !== undefined ? edits[item.id] : getPrice(item);
  const hasEdits = Object.keys(edits).length > 0;

  const setPrice = (itemId, value) => {
    const num = value === "" ? 0 : Number(value);
    setEdits((prev) => ({ ...prev, [itemId]: isNaN(num) ? 0 : num }));
  };

  // Bulk apply percentage to all filtered items
  const applyBulkPct = () => {
    const pct = Number(bulkPct);
    if (isNaN(pct) || bulkPct === "") return;
    const factor = 1 + pct / 100;
    const newEdits = {};
    filtered.forEach((item) => {
      const base = getPrice(item);
      newEdits[item.id] = Math.round(base * factor);
    });
    setEdits((prev) => ({ ...prev, ...newEdits }));
    toast({ title: `${pct > 0 ? "+" : ""}${pct}% applied to ${filtered.length} items`, duration: 1500 });
  };

  // Set all to a percentage of another price type (e.g., wholesale = 80% of retail)
  const setAllFromSource = (sourceField, pct) => {
    const newEdits = {};
    filtered.forEach((item) => {
      const base = item[sourceField] || 0;
      newEdits[item.id] = Math.round(base * (pct / 100));
    });
    setEdits((prev) => ({ ...prev, ...newEdits }));
  };

  const saveAll = async () => {
    if (!hasEdits) return;
    setSaving(true);
    try {
      const updates = Object.entries(edits).map(([id, val]) => ({ id, [activeType.field]: val }));
      for (let i = 0; i < updates.length; i += 100) {
        await db.StockItem.bulkUpdate(updates.slice(i, i + 100));
      }
      // Update local state
      setItems((prev) => prev.map((it) => edits[it.id] !== undefined ? { ...it, [activeType.field]: edits[it.id] } : it));
      setEdits({});
      toast({ title: `${updates.length} prices updated`, duration: 1500 });
    } catch (e) {
      toast({ title: "Save failed — will retry when online", duration: 2000 });
    }
    setSaving(false);
  };

  const canEdit = isAdmin;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 mb-3">
      <div className="flex items-center gap-2 mb-3">
        <Tag size={18} className="text-slate-400" />
        <h3 className="font-medium text-slate-900 text-sm">Quick Price Adjust · قیمتIT</h3>
      </div>

      {/* Price type tabs */}
      <div className="flex gap-2 mb-3">
        {visibleTypes.map((pt) => (
          <button
            key={pt.key}
            onClick={() => setActiveKey(pt.key)}
            className={`flex-1 flex flex-col items-center py-2 rounded-lg border text-xs font-semibold transition-all active:scale-95 ${
              activeKey === pt.key
                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                : "bg-slate-50 text-slate-600 border-slate-200 hover:border-primary/30"
            }`}
          >
            <span>{pt.label}</span>
            <span className="text-[10px] opacity-70">{pt.urdu}</span>
          </button>
        ))}
        {!isAdmin && (
          <button
            onClick={() => setShowBuying(!showBuying)}
            className="flex items-center justify-center px-2 rounded-lg border border-slate-200 text-slate-400 active:scale-95"
            title="Toggle buying price visibility"
          >
            {showBuying ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        )}
      </div>

      {/* Privacy note */}
      <p className="text-[10px] text-slate-400 mb-3 leading-relaxed">
        {activeType.adminOnly
          ? "🔒 Buying price — admin & staff only, never shown to customers."
          : "👁 Shown publicly on the Online Order page."}
      </p>

      {/* Bulk actions */}
      {canEdit && (
        <div className="flex gap-2 mb-3">
          <div className="flex-1 flex items-center gap-1.5">
            <input
              type="number"
              value={bulkPct}
              onChange={(e) => setBulkPct(e.target.value)}
              placeholder="±%"
              className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
            />
            <button onClick={applyBulkPct} className="flex items-center gap-1 bg-slate-100 hover:bg-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 active:scale-95">
              <Percent size={12} /> Apply to all
            </button>
          </div>
          {activeType.key !== "buying" && (
            <select
              onChange={(e) => {
                const val = e.target.value;
                if (!val) return;
                const [field, pct] = val.split(":");
                setAllFromSource(field, Number(pct));
              }}
              defaultValue=""
              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
            >
              <option value="">Set from…</option>
              <option value="price:100">= 100% of Buying</option>
              <option value="price:80">= 80% of Buying</option>
              <option value="retail_price:100">= 100% of Retail</option>
              <option value="retail_price:80">= 80% of Retail</option>
              <option value="wholesale_price:125">= 125% of Wholesale</option>
            </select>
          )}
        </div>
      )}

      {/* Search */}
      <div className="relative mb-3">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search items…"
          className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-primary"
        />
      </div>

      {/* Items list */}
      <div className="max-h-[320px] overflow-y-auto space-y-1.5 pr-1">
        {loading && (
          <div className="flex items-center justify-center py-8 text-slate-400">
            <Loader2 size={20} className="animate-spin" />
          </div>
        )}
        {!loading && filtered.length === 0 && (
          <p className="text-center text-xs text-slate-400 py-6">No items found.</p>
        )}
        {!loading && filtered.map((item) => {
          const val = getEdited(item);
          const changed = edits[item.id] !== undefined;
          return (
            <div key={item.id} className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors ${changed ? "border-primary/40 bg-primary/5" : "border-slate-100"}`}>
              {item.image_url ? (
                <img src={item.image_url} alt="" loading="lazy" className="w-8 h-8 rounded-md object-cover shrink-0" />
              ) : (
                <div className="w-8 h-8 rounded-md bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-400 shrink-0">{(item.name || "?").charAt(0)}</div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-slate-800 truncate" dir="auto">{item.name}</p>
                <p className="text-[10px] text-slate-400">{item.category}</p>
              </div>
              {canEdit ? (
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] text-slate-400">Rs</span>
                  <input
                    type="number"
                    value={val}
                    onChange={(e) => setPrice(item.id, e.target.value)}
                    className="w-20 rounded-md border border-slate-200 px-2 py-1 text-xs text-right tabular-nums focus:outline-none focus:border-primary"
                  />
                </div>
              ) : (
                <span className="text-xs font-semibold text-slate-700 tabular-nums shrink-0">Rs {val.toLocaleString()}</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Save bar */}
      {canEdit && hasEdits && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 pt-3 border-t border-slate-100"
        >
          <button
            onClick={saveAll}
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-lg px-3 py-2.5 text-sm font-semibold active:scale-95 disabled:opacity-50"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            Save {Object.keys(edits).length} price{Object.keys(edits).length > 1 ? "s" : ""}
          </button>
        </motion.div>
      )}
    </div>
  );
}