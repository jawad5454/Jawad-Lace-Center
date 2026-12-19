import { useState, useEffect, useMemo } from "react";
import { db } from "@/lib/offlineDb";
import { useBranch } from "@/lib/branchContext";
import { usePermissions } from "@/lib/roles";
import { useToast } from "@/components/ui/use-toast";
import { motion } from "framer-motion";
import { Palette, Search, Eye, EyeOff, Loader2, Check } from "lucide-react";

export default function QuickColorManage() {
  const { getBranchQuery, matchesBranch, selectedBranches } = useBranch();
  const { isAdmin } = usePermissions();
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [hidden, setHidden] = useState({}); // colorName -> true (will be hidden)

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    db.StockItem.filter(getBranchQuery(), "sort_order", 500).then((raw) => {
      if (cancelled) return;
      const data = Array.isArray(raw) ? raw : (raw && raw.items) || [];
      setItems(data.filter(matchesBranch));
      // Pre-check colors that are already removed across all items
      const colorMap = {};
      data.forEach((item) => {
        const removed = item.removed_colors || [];
        removed.forEach((c) => { colorMap[c] = (colorMap[c] || 0) + 1; });
      });
      const allHidden = {};
      Object.entries(colorMap).forEach(([c, count]) => {
        if (count >= data.length) allHidden[c] = true;
      });
      setHidden(allHidden);
      setLoading(false);
    }).catch(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedBranches]);

  // Collect all unique colors across items
  const allColors = useMemo(() => {
    const set = new Set();
    items.forEach((item) => {
      Object.keys(item.color_quantities || {}).forEach((c) => set.add(c));
      (item.custom_colors || []).forEach((c) => set.add(c));
      (item.removed_colors || []).forEach((c) => set.add(c));
    });
    return Array.from(set).sort();
  }, [items]);

  const filteredColors = useMemo(() => {
    if (!search.trim()) return allColors;
    const q = search.toLowerCase();
    return allColors.filter((c) => c.toLowerCase().includes(q));
  }, [allColors, search]);

  const toggleColor = (color) => {
    setHidden((prev) => ({ ...prev, [color]: !prev[color] }));
  };

  const hiddenCount = Object.values(hidden).filter(Boolean).length;

  const applyAll = async () => {
    setSaving(true);
    try {
      const colorsToHide = Object.entries(hidden).filter(([, v]) => v).map(([k]) => k);
      const colorsToRestore = Object.entries(hidden).filter(([, v]) => !v).map(([k]) => k);

      const updates = items.map((item) => {
        const currentRemoved = new Set(item.removed_colors || []);
        // Add hidden colors
        colorsToHide.forEach((c) => currentRemoved.add(c));
        // Remove restored colors
        colorsToRestore.forEach((c) => currentRemoved.delete(c));
        return { id: item.id, removed_colors: Array.from(currentRemoved) };
      });

      for (let i = 0; i < updates.length; i += 100) {
        await db.StockItem.bulkUpdate(updates.slice(i, i + 100));
      }

      // Update local state
      setItems((prev) => prev.map((it) => {
        const upd = updates.find((u) => u.id === it.id);
        return upd ? { ...it, removed_colors: upd.removed_colors } : it;
      }));

      toast({ title: `Colors updated for ${items.length} items`, duration: 1500 });
    } catch (e) {
      toast({ title: "Save failed — will retry when online", duration: 2000 });
    }
    setSaving(false);
  };

  if (!isAdmin) return null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 mb-3">
      <div className="flex items-center gap-2 mb-3">
        <Palette size={18} className="text-slate-400" />
        <h3 className="font-medium text-slate-900 text-sm">Quick Color Manage · رنگ</h3>
      </div>
      <p className="text-[10px] text-slate-400 mb-3 leading-relaxed">
        Hide non-essential colors or restore essential ones across all items at once. Hidden colors keep their saved quantities — they just stop showing.
      </p>

      {/* Search */}
      <div className="relative mb-3">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search colors…"
          className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-primary"
        />
      </div>

      {/* Color chips */}
      <div className="max-h-[240px] overflow-y-auto pr-1">
        {loading && (
          <div className="flex items-center justify-center py-8 text-slate-400">
            <Loader2 size={20} className="animate-spin" />
          </div>
        )}
        {!loading && filteredColors.length === 0 && (
          <p className="text-center text-xs text-slate-400 py-6">No colors found.</p>
        )}
        {!loading && (
          <div className="flex flex-wrap gap-1.5">
            {filteredColors.map((color) => {
              const isHidden = hidden[color];
              return (
                <button
                  key={color}
                  onClick={() => toggleColor(color)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                    isHidden
                      ? "bg-slate-100 text-slate-400 border-slate-200 line-through opacity-60"
                      : "bg-primary/10 text-primary border-primary/30"
                  }`}
                >
                  {isHidden ? <EyeOff size={11} /> : <Eye size={11} />}
                  {color}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Summary + Save */}
      {hiddenCount > 0 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3 pt-3 border-t border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-slate-500">
              <span className="font-semibold text-slate-700">{hiddenCount}</span> color{hiddenCount > 1 ? "s" : ""} to hide ·{" "}
              <span className="font-semibold text-slate-700">{allColors.length - hiddenCount}</span> visible
            </p>
          </div>
          <button
            onClick={applyAll}
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-lg px-3 py-2.5 text-sm font-semibold active:scale-95 disabled:opacity-50"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
            Apply to {items.length} items
          </button>
        </motion.div>
      )}
    </div>
  );
}