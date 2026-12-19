import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import BackButton from "@/components/BackButton";
import { base44 } from "@/api/base44Client";
import { ArrowRight, PackageCheck, Layers } from "lucide-react";
import { getColorBg, getContrastTextColor } from "@/lib/colors";
import BranchBadge from "@/components/stock/BranchBadge";
import { trackEvent } from "@/lib/analytics";
import { readPurchaseEntries, cachePurchaseEntries, subscribeLocalPurchases } from "@/lib/purchaseQueue";
import { db } from "@/lib/offlineDb";
import BluetoothPrintButton from "@/components/printer/BluetoothPrintButton";
import { distributionReceipt } from "@/lib/printer/receipts";

/**
 * Taqseem (distribution): shows ONLY the colours that were already bought
 * (cleared) and how much of each goes to which branch, so the goods brought
 * back from the market can be sorted shop by shop. Nothing is written to
 * stock here.
 */
export default function Distribution() {
  const [entries, setEntries] = useState(() => readPurchaseEntries());
  const [branches, setBranches] = useState([]);
  const [stockMap, setStockMap] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    trackEvent("page_view_distribution");
    const refresh = (list) => setEntries(list || readPurchaseEntries());
    const unsubLocal = subscribeLocalPurchases(refresh);
    base44.entities.PurchaseEntry.list("-created_date", 2000)
      .then((data) => { cachePurchaseEntries(data); refresh(); setLoading(false); })
      .catch(() => setLoading(false));
    db.Branch.list("sort_order", 50).then(setBranches).catch(() => {});
    db.StockItem.list("sort_order", 1000)
      .then((items) => { const map = {}; items.forEach((i) => { map[i.id] = i; }); setStockMap(map); })
      .catch(() => {});
    return () => unsubLocal();
  }, []);

  const sortedBranches = useMemo(
    () => [...branches].sort((a, b) => (a.name || "").localeCompare(b.name || "")),
    [branches]
  );

  // Group the bought colours by item, then by colour, then by branch.
  const itemGroups = useMemo(() => {
    const byItem = new Map();
    for (const entry of entries) {
      const itemKey = entry.item_id || `name:${entry.item_name}`;
      let group = byItem.get(itemKey);
      if (!group) {
        group = { key: itemKey, name: entry.item_name, itemId: entry.item_id || "", colors: new Map() };
        byItem.set(itemKey, group);
      }
      let colorRow = group.colors.get(entry.color || "");
      if (!colorRow) {
        colorRow = { color: entry.color || "", total: 0, branches: new Map() };
        group.colors.set(entry.color || "", colorRow);
      }
      const qty = Number(entry.qty) || 0;
      colorRow.total += qty;
      colorRow.branches.set(entry.branch_id || "", (colorRow.branches.get(entry.branch_id || "") || 0) + qty);
    }
    return Array.from(byItem.values()).map((group) => ({
      ...group,
      colors: Array.from(group.colors.values()).map((colorRow) => ({
        ...colorRow,
        branches: Array.from(colorRow.branches, ([branchId, qty]) => ({ branchId, qty })),
      })),
    }));
  }, [entries]);

  const totalPieces = useMemo(
    () => itemGroups.reduce((sum, g) => sum + g.colors.reduce((s, c) => s + c.total, 0), 0),
    [itemGroups]
  );

  const printSpec = useMemo(() => distributionReceipt({
    groups: itemGroups.map((group) => ({
      name: group.name,
      colors: group.colors.map((colorRow) => ({
        color: colorRow.color,
        total: colorRow.total,
        branches: colorRow.branches.map((b) => ({
          label: sortedBranches.find((branch) => branch.id === b.branchId)?.name || "—",
          qty: b.qty,
        })),
      })),
    })),
  }), [itemGroups, sortedBranches]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-7 h-7 border-3 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto">
      <div className="flex items-center gap-2 mb-3">
        <BackButton className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200" />
        <div className="flex-1">
          <h2 className="text-lg font-bold text-slate-900">Taqseem · تقسیم</h2>
          <p className="text-xs text-slate-500">{itemGroups.length} items · {totalPieces} pieces</p>
        </div>
        {itemGroups.length > 0 && <BluetoothPrintButton spec={printSpec} label="Print" size="sm" />}
      </div>

      {sortedBranches.length > 1 && (
        <div className="flex items-center gap-3 mb-4 px-1 flex-wrap">
          <span className="text-xs text-slate-500 font-semibold">Shops:</span>
          {sortedBranches.map((b) => (
            <span key={b.id} className="flex items-center gap-1.5">
              <BranchBadge branchId={b.id} branches={sortedBranches} />
              <span className="text-xs text-slate-600">{b.name}</span>
            </span>
          ))}
        </div>
      )}

      {itemGroups.length === 0 ? (
        <div className="text-center py-16 px-4">
          <PackageCheck size={56} className="text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 mb-2">Abhi kuch nahi khareeda gaya</p>
          <p className="text-sm text-slate-400">Jo colour item page se clear / bought honge woh yahan taqseem ke liye aa jayenge</p>
        </div>
      ) : (
        <div className="space-y-4">
          {itemGroups.map((group) => {
            const stock = stockMap[group.itemId];
            return (
              <div key={group.key} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="flex items-center gap-2.5 px-3 py-2.5 bg-slate-100">
                  {stock?.image_url ? (
                    <img src={stock.image_url} alt={group.name} className="w-9 h-9 rounded-lg object-cover bg-white shrink-0" />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center shrink-0">
                      <Layers size={16} className="text-slate-300" />
                    </div>
                  )}
                  <p className="text-sm font-bold text-slate-800 flex-1 min-w-0 truncate">{group.name}</p>
                </div>
                <div className="p-2 space-y-1.5">
                  {group.colors.map((colorRow) => {
                    const bg = stock?.color_bg_colors?.[colorRow.color] || getColorBg(colorRow.color) || "#f1f5f9";
                    const text = stock?.color_text_colors?.[colorRow.color] || getContrastTextColor(bg);
                    return (
                      <div key={colorRow.color || "_"} className="rounded-xl border-2 border-black/10 p-2" style={{ backgroundColor: bg }}>
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full border-2 shrink-0" style={{ borderColor: text }} />
                          <p className="text-sm font-bold flex-1 min-w-0 truncate" style={{ color: text }}>{colorRow.color || "—"}</p>
                          <span className="text-lg font-extrabold tabular-nums shrink-0" style={{ color: text }}>{colorRow.total}</span>
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 pl-7 flex-wrap">
                          {colorRow.branches.map((b) => (
                            <span key={b.branchId || "_none"} className="flex items-center gap-1">
                              <BranchBadge branchId={b.branchId} branches={sortedBranches} />
                              <span className="text-sm font-bold tabular-nums" style={{ color: text }}>{b.qty}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}