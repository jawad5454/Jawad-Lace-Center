import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import BackButton from "@/components/BackButton";
import { db } from "@/lib/offlineDb";
import { useLanguage } from "@/lib/i18n";
import { useBranch } from "@/lib/branchContext";
import { getColorsForCategory, getColorBg, getContrastTextColor } from "@/lib/colors";
import { cacheItems, getCachedItems, updateCachedItem } from "@/lib/offlineCache";
import { getFound, toggleFound, resetFound } from "@/lib/shoppingList";
import { useCombinedMode, groupItemsAcrossBranches, groupColorTotals } from "@/lib/combinedPurchase";
import CombinedToggle from "@/components/stock/CombinedToggle";
import { trackEvent } from "@/lib/analytics";
import EntryModeToggle, { useEntryMode, useButtonStep } from "@/components/stock/EntryModeToggle";
import BranchBadge from "@/components/stock/BranchBadge";
import { ArrowRight, Check, RotateCcw, CheckCircle2, ChevronDown, Undo2, Redo2 } from "lucide-react";
import BluetoothPrintButton from "@/components/printer/BluetoothPrintButton";
import { shoppingListReceipt } from "@/lib/printer/receipts";

const STANDARD_CATS = ["LACE", "DAHGA", "PEARL"];
const categoryLabels = { LACE: "Lace", DAHGA: "Thread", PEARL: "Pearl" };

const dedupColors = (colors) => {
  const seen = new Set(); const result = [];
  for (const c of colors) { if (!seen.has(c)) { seen.add(c); result.push(c); } }
  return result;
};

export default function ShoppingList() {
  const { t } = useLanguage();
  const { getBranchQuery, matchesBranch, selectedBranches } = useBranch();
  const [rawItems, setRawItems] = useState([]);
  const [customCats, setCustomCats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [found, setFound] = useState(getFound());
  const [foundHistory, setFoundHistory] = useState([]);
  const [foundRedo, setFoundRedo] = useState([]);
  const [entryMethod, setEntryMode] = useEntryMode();
  const [buttonStep, setButtonStep] = useButtonStep();
  const [openItemId, setOpenItemId] = useState(null);
  const [branches, setBranches] = useState([]);
  const [combined, setCombined] = useCombinedMode();

  const toggleItem = (itemId) => {
    setOpenItemId((prev) => (prev === itemId ? null : itemId));
  };

  const sortedBranches = useMemo(
    () => [...branches].sort((a, b) => (a.name || "").localeCompare(b.name || "")),
    [branches]
  );
  const showBranchBadge = selectedBranches.length === 0;
  // Combined totals only make sense while every branch is in view.
  const canCombine = selectedBranches.length === 0 && branches.length > 1;
  const showCombined = combined && canCombine;
  // A combined row is "found" when every branch's copy of that colour was ticked.
  const entryFound = (e) => (e.baseKeys ? e.baseKeys.every((k) => found[k]) : !!found[e.key]);

  useEffect(() => {
    trackEvent("page_view_shopping_list");
    const cached = getCachedItems().filter(matchesBranch);
    if (cached.length) { setRawItems(cached); setLoading(false); }
    db.StockItem.filter(getBranchQuery(), "-total_amount", 500).then((data) => {
      setRawItems(data.filter(matchesBranch)); cacheItems(data); setLoading(false);
    }).catch(() => { if (!cached.length) setLoading(false); });
    db.Category.list("sort_order", 100).then(setCustomCats).catch(() => {});
    db.Branch.list("sort_order", 50).then(setBranches).catch(() => {});
  }, [selectedBranches]);

  const checklist = useMemo(() => {
    const catOrder = [...STANDARD_CATS, ...customCats.map((c) => c.name)];
    const groups = [];
    for (const cat of catOrder) {
      const catItems = rawItems.filter((i) => i.category === cat);
      // Combined mode merges the shop copies of one product into a single row.
      const sources = showCombined
        ? groupItemsAcrossBranches(catItems).map((g) => ({ key: g.key, items: g.items }))
        : catItems.map((i) => ({ key: i.id, items: [i] }));
      const itemGroups = [];
      for (const source of sources) {
        const head = source.items[0];
        const isCombined = source.items.length > 1;
        const colors = dedupColors([...getColorsForCategory(head.category), ...source.items.flatMap((i) => i.custom_colors || [])]);
        const totals = isCombined ? groupColorTotals({ items: source.items }) : null;
        const colorEntries = [];
        for (const color of colors) {
          const qty = isCombined ? (totals[color] || 0) : (Number(head.color_quantities?.[color]) || 0);
          if (qty > 0) {
            const owner = source.items.find((i) => i.color_bg_colors?.[color]) || head;
            const bg = owner.color_bg_colors?.[color] || getColorBg(color) || "#f8fafc";
            const textCol = owner.color_text_colors?.[color] || getContrastTextColor(bg);
            colorEntries.push({
              key: isCombined ? `${source.key}_${color}` : `${head.id}_${color}`,
              baseKeys: source.items.map((i) => `${i.id}_${color}`),
              itemId: head.id,
              color, qty, bg, textCol, combined: isCombined,
            });
          }
        }
        if (colorEntries.length) itemGroups.push({ item: head, items: source.items, colorEntries });
      }
      if (itemGroups.length) groups.push({ cat, label: categoryLabels[cat] || cat, itemGroups });
    }
    return groups;
  }, [rawItems, customCats, showCombined]);

  const totalEntries = checklist.reduce((s, g) => s + g.itemGroups.reduce((ss, ig) => ss + ig.colorEntries.length, 0), 0);
  const foundCount = checklist.reduce((s, g) => s + g.itemGroups.reduce((ss, ig) => ss + ig.colorEntries.filter(entryFound).length, 0), 0);

  const persistFound = (newFound) => {
    try { localStorage.setItem("stockmaster_shopping_found", JSON.stringify(newFound)); } catch {}
  };

  // A combined row carries every shop's key, so ticking it ticks all of them.
  const handleToggle = (keys) => {
    const list = Array.isArray(keys) ? keys : [keys];
    setFoundHistory((h) => [...h, found]);
    setFoundRedo([]);
    const newFound = { ...found };
    const allFound = list.every((k) => newFound[k]);
    for (const k of list) { if (allFound) delete newFound[k]; else newFound[k] = Date.now(); }
    persistFound(newFound);
    setFound(newFound);
    trackEvent("shopping_toggle");
  };

  const handleUndo = () => {
    if (!foundHistory.length) return;
    setFoundRedo((r) => [...r, found]);
    const prev = foundHistory[foundHistory.length - 1];
    setFoundHistory((h) => h.slice(0, -1));
    persistFound(prev);
    setFound(prev);
  };

  const handleRedo = () => {
    if (!foundRedo.length) return;
    setFoundHistory((h) => [...h, found]);
    const next = foundRedo[foundRedo.length - 1];
    setFoundRedo((r) => r.slice(0, -1));
    persistFound(next);
    setFound(next);
  };

  const handleReset = () => {
    setFoundHistory((h) => [...h, found]);
    setFoundRedo([]);
    resetFound();
    setFound({});
    trackEvent("shopping_reset");
  };

  const handleQtyChange = async (itemId, color, newQty) => {
    const n = Math.max(0, Number(newQty) || 0);
    const target = rawItems.find((i) => i.id === itemId);
    if (!target) return;
    const cq = { ...(target.color_quantities || {}), [color]: n };
    const total_quantity = Object.values(cq).reduce((s, v) => s + (Number(v) || 0), 0);
    const total_amount = total_quantity * (target.price || 0);
    setRawItems((prev) => prev.map((it) => it.id === itemId ? { ...it, color_quantities: cq, total_quantity, total_amount } : it));
    updateCachedItem(itemId, { color_quantities: cq, total_quantity, total_amount });
    try { await db.StockItem.update(itemId, { color_quantities: cq, total_quantity, total_amount }); } catch {}
  };

  if (loading) return (<div className="flex items-center justify-center h-64"><div className="w-7 h-7 border-3 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>);

  return (
    <div className="max-w-md mx-auto" dir="ltr">
      <div className="flex items-center gap-2 mb-3">
        <BackButton className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200" />
        <div className="flex-1">
          <h2 className="text-lg font-bold text-slate-900">Shopping List</h2>
          <p className="text-xs text-slate-500">{foundCount} / {totalEntries} found</p>
        </div>
        {totalEntries > 0 && (
          <div className="flex items-center gap-1">
            <button onClick={handleUndo} disabled={!foundHistory.length} className="p-1.5 rounded-lg bg-slate-100 text-slate-600 disabled:opacity-30 active:bg-slate-200 transition-colors" title="Undo">
              <Undo2 size={15} />
            </button>
            <button onClick={handleRedo} disabled={!foundRedo.length} className="p-1.5 rounded-lg bg-slate-100 text-slate-600 disabled:opacity-30 active:bg-slate-200 transition-colors" title="Redo">
              <Redo2 size={15} />
            </button>
            <button onClick={handleReset} className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5">
              <RotateCcw size={13} /> Reset
            </button>
          </div>
        )}
      </div>

      {checklist.length > 0 && (
        <BluetoothPrintButton
          className="w-full mb-3"
          label="Shopping list print karein"
          spec={shoppingListReceipt({ groups: checklist })}
        />
      )}

      {/* Progress bar */}
      {totalEntries > 0 && (
        <div className="h-2 bg-slate-200 rounded-full overflow-hidden mb-4">
          <div className="h-full bg-emerald-500" style={{ width: `${totalEntries ? (foundCount / totalEntries) * 100 : 0}%` }} />
        </div>
      )}

      {(totalEntries > 0 || canCombine) && (
        <div className="flex items-center justify-center gap-2 flex-wrap mb-4">
          {totalEntries > 0 && <EntryModeToggle entryMethod={entryMethod} setEntryMode={setEntryMode} />}
          {canCombine && <CombinedToggle on={showCombined} onChange={setCombined} />}
        </div>
      )}

      {showBranchBadge && sortedBranches.length > 1 && (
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

      {totalEntries === 0 ? (
        <div className="text-center py-16 px-4">
          <CheckCircle2 size={56} className="text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 mb-2">Shopping list is empty</p>
          <p className="text-sm text-slate-400 mb-6">Complete the Count Tour first so color quantities appear in this list</p>
          <Link to="/count" className="inline-flex items-center gap-2 bg-slate-900 text-white rounded-xl px-5 py-3 font-medium text-sm">
            Start Count Tour
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {checklist.map((group) => (
            <div key={group.cat}>
              <h3 className="text-sm font-bold text-slate-500 mb-2 px-1">{group.label} <span className="text-slate-300 font-normal">({group.itemGroups.reduce((s, ig) => s + ig.colorEntries.filter((e) => !entryFound(e)).length, 0)} left)</span></h3>
              {group.itemGroups.map((ig) => {
                const isOpen = openItemId === ig.item.id;
                const leftCount = ig.colorEntries.filter((e) => !entryFound(e)).length;
                return (
                <div key={ig.item.id} className="mb-3">
                  <button onClick={() => toggleItem(ig.item.id)} className="w-full flex items-center gap-2 mb-1.5 px-2 py-2 rounded-lg bg-slate-100 active:bg-slate-200 transition-colors">
                    <ChevronDown size={16} className={`text-slate-500 transition-transform shrink-0 ${isOpen ? "rotate-0" : "-rotate-90"}`} />
                    {showBranchBadge && ig.items.map((i) => <BranchBadge key={i.id} branchId={i.branch_id} branches={sortedBranches} />)}
                    <p className="text-sm font-bold text-slate-800 flex-1 text-left truncate">{ig.item.name}</p>
                    <span className="text-xs text-slate-400 tabular-nums shrink-0">{leftCount} left</span>
                  </button>
                  {isOpen && (
                  <div className="space-y-1.5">
                    {ig.colorEntries.filter((e) => !entryFound(e)).map((e) => {
                      const bg = e.bg;
                      const textCol = e.textCol;
                      return (
                        <div key={e.key} onClick={() => handleToggle(e.baseKeys)}
                          className="w-full flex items-center gap-3 rounded-xl border-2 p-3 transition-all active:scale-[0.99] cursor-pointer border-black/10"
                          style={{ backgroundColor: bg }}>
                          <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 border-2" style={{ borderColor: textCol }} />
                          <div className="flex-1 min-w-0 text-left">
                            <p className="text-sm font-bold truncate" style={{ color: textCol }}>{e.color}</p>
                          </div>
                          {e.combined ? (
                            <span className="text-sm font-bold tabular-nums shrink-0 px-2 py-1 rounded-lg bg-white/80" style={{ color: textCol }}>{e.qty}</span>
                          ) : entryMethod === "buttons" ? (
                            <div className="flex items-center gap-1 shrink-0" onClick={(ev) => ev.stopPropagation()}>
                              <button type="button" onClick={() => handleQtyChange(e.itemId, e.color, e.qty - buttonStep)} className="w-7 h-7 rounded-lg bg-white/80 border border-black/10 text-slate-700 font-bold">−</button>
                              <span className="text-sm font-bold tabular-nums w-8 text-center">{e.qty}</span>
                              <button type="button" onClick={() => handleQtyChange(e.itemId, e.color, e.qty + buttonStep)} className="w-7 h-7 rounded-lg bg-white/80 border border-black/10 text-slate-700 font-bold">+</button>
                            </div>
                          ) : entryMethod === "keyboard" ? (
                            <input type="number" min="0" value={e.qty} onChange={(ev) => handleQtyChange(e.itemId, e.color, ev.target.value)} onClick={(ev) => ev.stopPropagation()} className="w-16 text-center text-sm font-bold tabular-nums border rounded-lg px-1 py-1 bg-white/80 text-slate-900 focus:outline-none" />
                          ) : (
                            <span className="text-sm font-bold tabular-nums shrink-0 px-2 py-1 rounded-lg bg-white/80" style={{ color: textCol }}>{e.qty}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  )}
                </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}