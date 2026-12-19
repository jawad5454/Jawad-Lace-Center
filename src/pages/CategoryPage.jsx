import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import BackButton from "@/components/BackButton";
import { db } from "@/lib/offlineDb";
import { ArrowRight, Plus, Search, Eraser, Printer, MoreVertical, Undo2, Redo2, Star, Eye, ShoppingBag, ShoppingCart, Receipt, ChevronDown, SlidersHorizontal, Check, Images } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { useBranch } from "@/lib/branchContext";
import { useViewMode } from "@/lib/viewMode";
import { useSwipe } from "@/lib/useSwipe";
import { cacheItems, getCachedItemsByCategory, updateCachedItem, getCachedCategories, cacheCategories } from "@/lib/offlineCache";
import { getCategoryColumns, saveCategoryColumns } from "@/lib/layoutConfig";
import { trackEvent } from "@/lib/analytics";
import { useToast } from "@/components/ui/use-toast";
import AddItemDialog from "@/components/stock/AddItemDialog";
import ConfirmDialog from "@/components/stock/ConfirmDialog";
import BulkPrintDialog from "@/components/stock/BulkPrintDialog";
import BulkPhotoUpload from "@/components/stock/BulkPhotoUpload";
import ActionSheet from "@/components/stock/ActionSheet";
import MultiSelectBar from "@/components/stock/MultiSelectBar";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { usePermissions } from "@/lib/roles";
import BranchSwitcher from "@/components/stock/BranchSwitcher";
import BranchBadge from "@/components/stock/BranchBadge";
import { groupItemsAcrossBranches } from "@/lib/combinedPurchase";
import PullToRefresh from "@/components/PullToRefresh";
import { useIsMobile } from "@/hooks/use-mobile";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import AdaptiveMenu from "@/components/ui/AdaptiveMenu";

export default function CategoryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { toast } = useToast();
  const { getBranchQuery, matchesBranch, selectedBranches } = useBranch();
  const { mode: viewMode } = useViewMode();
  const [categoryColConfig, setCategoryColConfig] = useState(getCategoryColumns());
  const [lastAction, setLastAction] = useState(null);
  const [undone, setUndone] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const params = useParams();
  const category = params.catName || location.pathname.replace("/", "");
  const catKey = category.toUpperCase();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showPrintAll, setShowPrintAll] = useState(false);
  const [showBulkPhotos, setShowBulkPhotos] = useState(false);
  const [sheetItem, setSheetItem] = useState(null);
  const [selectedItems, setSelectedItems] = useState(new Set());
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [customCats, setCustomCats] = useState([]);
  const [branches, setBranches] = useState([]);
  const { canManage, canDelete, canCreateRecords } = usePermissions();
  const isMobile = useIsMobile();
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [filters, setFilters] = useState(() => {
    try { const s = localStorage.getItem(`filters_${catKey}`); if (s) return JSON.parse(s); } catch {}
    return { search: "", priceMin: "", priceMax: "", stockFilter: "all", amountMin: "", amountMax: "" };
  });
  const [pickMode, setPickMode] = useState(() => { try { return sessionStorage.getItem(`pickMode_${catKey}`) === "1"; } catch { return false; } });
  const [pickedItems, setPickedItems] = useState(() => {
    try { const s = sessionStorage.getItem(`picked_${catKey}`); if (s) return new Set(JSON.parse(s)); } catch {}
    return new Set();
  });
  const [showPickedOnly, setShowPickedOnly] = useState(() => { try { return sessionStorage.getItem(`showPickedOnly_${catKey}`) === "1"; } catch { return false; } });

  const allPaths = useMemo(() => ["/lace", "/dahga", "/pearl", ...customCats.map((c) => `/category/${c.name}`)], [customCats]);
  const currentPathIdx = allPaths.indexOf(location.pathname);
  const swipeHandlers = useSwipe({
    onSwipeLeft: () => { if (currentPathIdx >= 0 && currentPathIdx < allPaths.length - 1) navigate(allPaths[currentPathIdx + 1]); },
    onSwipeRight: () => { if (currentPathIdx > 0) navigate(allPaths[currentPathIdx - 1]); },
    threshold: (() => { try { return Number(localStorage.getItem("swipe_threshold")) || 120; } catch { return 120; } })(),
  });

  useEffect(() => {
    trackEvent("page_view_category", { category: catKey });
    setLoading(true);
    const cached = getCachedItemsByCategory(catKey);
    if (cached.length > 0) { setItems(cached.filter(matchesBranch)); setLoading(false); }
    const query = { ...getBranchQuery(), category: catKey };
    db.StockItem.filter(query, "sort_order", 500).then((raw) => {
      const data = Array.isArray(raw) ? raw : (raw && raw.items) || [];
      const filtered = data.filter(matchesBranch);
      setItems(filtered); cacheItems(filtered); setLoading(false);
    }).catch(() => { if (cached.length === 0) setLoading(false); });
    const cachedCats = getCachedCategories();
    if (cachedCats) setCustomCats(cachedCats);
    db.Category.list("sort_order", 100).then((data) => { setCustomCats(data); cacheCategories(data); }).catch(() => {});
    db.Branch.list("sort_order", 50).then(setBranches).catch(() => {});
  }, [catKey, selectedBranches]);

  useEffect(() => {
    const unsub = db.StockItem.subscribe((event) => {
      if (event.type === "update") setItems((prev) => prev.map((i) => (i.id === event.data.id ? { ...i, ...event.data } : i)));
      if (event.type === "create" && event.data.category === catKey) setItems((prev) => prev.some((i) => i.id === event.data.id) ? prev : [...prev, event.data]);
      if (event.type === "delete") setItems((prev) => prev.filter((i) => i.id !== event.data.id));
    });
    return unsub;
  }, [catKey]);

  const updateFilter = (key, value) => setFilters((prev) => ({ ...prev, [key]: value }));

  const togglePick = (id) => setPickedItems((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const clearPicks = () => { setPickedItems(new Set()); setShowPickedOnly(false); };

  useEffect(() => { try { localStorage.setItem(`filters_${catKey}`, JSON.stringify(filters)); } catch {} }, [filters, catKey]);
  useEffect(() => { try { sessionStorage.setItem(`pickMode_${catKey}`, pickMode ? "1" : "0"); } catch {} }, [pickMode, catKey]);
  useEffect(() => { try { sessionStorage.setItem(`picked_${catKey}`, JSON.stringify([...pickedItems])); } catch {} }, [pickedItems, catKey]);
  useEffect(() => { try { sessionStorage.setItem(`showPickedOnly_${catKey}`, showPickedOnly ? "1" : "0"); } catch {} }, [showPickedOnly, catKey]);
  useEffect(() => {
    if (loading) return;
    try { const s = sessionStorage.getItem(`catScroll_${catKey}`); if (s) { requestAnimationFrame(() => window.scrollTo(0, Number(s))); sessionStorage.removeItem(`catScroll_${catKey}`); } } catch {}
  }, [loading, catKey]);

  // All Branches mode: the same product from every shop shows as ONE row with
  // the quantities added up (37 + 230 = 267), plus the per-shop split underneath.
  const mergeBranches = selectedBranches.length === 0 && branches.length > 1 && !pickMode && !multiSelectMode && !showPickedOnly;

  const rows = useMemo(() => {
    if (!mergeBranches) return items.map((i) => ({ key: i.id, item: i, group: [i], qty: i.total_quantity || 0, amount: i.total_amount || 0 }));
    return groupItemsAcrossBranches(items).map((g) => ({
      key: g.key,
      item: g.items.find((i) => !i.master_item_id) || g.items[0],
      group: g.items,
      qty: g.items.reduce((s, i) => s + (i.total_quantity || 0), 0),
      amount: g.items.reduce((s, i) => s + (i.total_amount || 0), 0),
    }));
  }, [items, mergeBranches]);

  const filtered = useMemo(() => {
    let result = [...rows];
    if (showPickedOnly) result = result.filter((r) => pickedItems.has(r.item.id));
    if (viewMode === "valuable") result = result.filter((r) => r.qty > 0);
    if (filters.search) result = result.filter((r) => r.item.name?.includes(filters.search));
    if (filters.priceMin !== "") result = result.filter((r) => (r.item.price || 0) >= Number(filters.priceMin));
    if (filters.priceMax !== "") result = result.filter((r) => (r.item.price || 0) <= Number(filters.priceMax));
    if (filters.stockFilter === "with") result = result.filter((r) => r.qty > 0);
    if (filters.stockFilter === "without") result = result.filter((r) => !r.qty);
    if (filters.amountMin !== "") result = result.filter((r) => r.amount >= Number(filters.amountMin));
    if (filters.amountMax !== "") result = result.filter((r) => r.amount <= Number(filters.amountMax));
    if (viewMode === "valuable") {
      result.sort((a, b) => b.amount - a.amount);
    } else {
      result.sort((a, b) => (a.item.sort_order ?? 0) - (b.item.sort_order ?? 0));
    }
    return result;
  }, [rows, filters, viewMode, showPickedOnly, pickedItems]);

  const sortedBranches = useMemo(() => [...branches].sort((a, b) => (a.name || "").localeCompare(b.name || "")), [branches]);
  const showBranchBadge = selectedBranches.length === 0;

  const totalAmount = filtered.reduce((s, r) => s + r.amount, 0);
  const totalQty = filtered.reduce((s, r) => s + r.qty, 0);

  const showPriority = !categoryColConfig.hidden.includes("priority");

  const handleClearCategoryQuantities = async () => {
    try {
      const targets = filtered.flatMap((r) => r.group);
      const before = targets.map((i) => ({ id: i.id, color_quantities: i.color_quantities || {}, total_quantity: i.total_quantity || 0, total_amount: i.total_amount || 0 }));
      setLastAction({ before, after: before.map((i) => ({ ...i, color_quantities: {}, total_quantity: 0, total_amount: 0 })) });
      setUndone(false);
      targets.forEach((i) => updateCachedItem(i.id, { color_quantities: {}, total_quantity: 0, total_amount: 0 }));
      if (selectedBranches.length > 1) {
        await db.StockItem.bulkUpdate(targets.map((i) => ({ id: i.id, color_quantities: {}, total_quantity: 0, total_amount: 0 })));
      } else {
        const query = { ...getBranchQuery(), category: catKey };
        await db.StockItem.updateMany(query, { $set: { color_quantities: {}, total_quantity: 0, total_amount: 0 } });
      }
      toast({ title: t("category.quantitiesCleared"), duration: 1500 });
    } catch (e) {}
  };

  const undo = async () => {
    if (!lastAction || restoring) return;
    setRestoring(true);
    try {
      lastAction.before.forEach((i) => updateCachedItem(i.id, { color_quantities: i.color_quantities, total_quantity: i.total_quantity, total_amount: i.total_amount }));
      await db.StockItem.bulkUpdate(lastAction.before.map((i) => ({ id: i.id, color_quantities: i.color_quantities, total_quantity: i.total_quantity, total_amount: i.total_amount })));
      setUndone(true);
      toast({ title: t("common.undo"), duration: 1000 });
    } catch (e) {}
    setRestoring(false);
  };
  const redo = async () => {
    if (!lastAction || !undone || restoring) return;
    setRestoring(true);
    try {
      lastAction.after.forEach((i) => updateCachedItem(i.id, { color_quantities: {}, total_quantity: 0, total_amount: 0 }));
      await db.StockItem.bulkUpdate(lastAction.after.map((i) => ({ id: i.id, color_quantities: {}, total_quantity: 0, total_amount: 0 })));
      setUndone(false);
      toast({ title: t("common.redo"), duration: 1000 });
    } catch (e) {}
    setRestoring(false);
  };

  const handleLongPressItem = (item) => { if (!multiSelectMode) { setMultiSelectMode(true); setSelectedItems(new Set([item.id])); } else toggleSelectItem(item.id); };
  const toggleSelectItem = (id) => setSelectedItems((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const handleBulkDeleteItems = async () => { try { const ids = Array.from(selectedItems); for (const id of ids) { await db.StockItem.delete(id); } setItems((prev) => prev.filter((i) => !selectedItems.has(i.id))); toast({ title: `${ids.length} items deleted`, duration: 1500 }); } catch (e) { toast({ title: "Could not delete items", variant: "destructive" }); } setMultiSelectMode(false); setSelectedItems(new Set()); };
  const handleBulkClearItems = async () => { try { const ids = Array.from(selectedItems); await db.StockItem.bulkUpdate(ids.map((id) => ({ id, color_quantities: {}, total_quantity: 0, total_amount: 0 }))); setItems((prev) => prev.map((i) => selectedItems.has(i.id) ? { ...i, color_quantities: {}, total_quantity: 0, total_amount: 0 } : i)); toast({ title: `${ids.length} items cleared`, duration: 1500 }); } catch (e) { toast({ title: "Could not clear items", variant: "destructive" }); } setMultiSelectMode(false); setSelectedItems(new Set()); };
  const cancelMultiSelect = () => { setMultiSelectMode(false); setSelectedItems(new Set()); };
  const longPressTimer = useRef(null);
  const longPressFired = useRef(false);
  const rowLongPress = (item) => {
    const go = () => { try { sessionStorage.setItem(`catScroll_${catKey}`, String(window.scrollY)); } catch {} navigate(`/item/${item.id}`); };
    return {
      onTouchStart: () => { longPressFired.current = false; if (longPressTimer.current) clearTimeout(longPressTimer.current); longPressTimer.current = setTimeout(() => { longPressFired.current = true; handleLongPressItem(item); }, 450); },
      onTouchEnd: () => { if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; } },
      onTouchMove: () => { if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; } },
      onContextMenu: (e) => { e.preventDefault(); handleLongPressItem(item); },
      onClick: () => { if (longPressFired.current) { longPressFired.current = false; return; } if (multiSelectMode) toggleSelectItem(item.id); else if (pickMode) togglePick(item.id); else go(); },
    };
  };

  const refreshData = async () => {
    try {
      const data = await db.StockItem.filter({ ...getBranchQuery(), category: catKey }, "sort_order", 500);
      setItems(data.filter(matchesBranch)); cacheItems(data);
    } catch {}
  };

  const FilterPanel = () => (
    <div className="p-2.5">
      <p className="text-xs font-semibold text-slate-500 mb-2">{t("category.priceRange")}</p>
      <div className="flex gap-1.5 mb-3">
        <Input type="number" placeholder={t("category.minPrice")} value={filters.priceMin} onChange={(e) => updateFilter("priceMin", e.target.value)} className="h-8 text-xs" />
        <Input type="number" placeholder={t("category.maxPrice")} value={filters.priceMax} onChange={(e) => updateFilter("priceMax", e.target.value)} className="h-8 text-xs" />
      </div>
      <p className="text-xs font-semibold text-slate-500 mb-2">{t("category.stock")}</p>
      <div className="flex flex-col gap-1 mb-3">
        {[{ val: "all", label: t("category.all") }, { val: "with", label: t("category.withStock") }, { val: "without", label: t("category.withoutStock") }].map((opt) => (
          <label key={opt.val} className="flex items-center gap-2 text-xs cursor-pointer"><input type="radio" checked={filters.stockFilter === opt.val} onChange={() => updateFilter("stockFilter", opt.val)} />{opt.label}</label>
        ))}
      </div>
      <p className="text-xs font-semibold text-slate-500 mb-2">{t("category.amountRange")}</p>
      <div className="flex gap-1.5">
        <Input type="number" placeholder={t("category.minPrice")} value={filters.amountMin} onChange={(e) => updateFilter("amountMin", e.target.value)} className="h-8 text-xs" />
        <Input type="number" placeholder={t("category.maxPrice")} value={filters.amountMax} onChange={(e) => updateFilter("amountMax", e.target.value)} className="h-8 text-xs" />
      </div>
    </div>
  );

  if (loading) return (<div className="flex items-center justify-center h-64"><div className="w-7 h-7 border-3 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>);

  return (
    <div {...swipeHandlers}>
      <PullToRefresh onRefresh={refreshData} />
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <BackButton className="text-slate-400 hover:text-slate-600 transition-colors shrink-0" />
          <h2 className="text-2xl font-bold font-heading text-slate-900 truncate">{t(`nav.${category}`)}</h2>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setPickMode((p) => !p)} className={`flex items-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${pickMode ? "bg-primary text-primary-foreground" : "bg-white border border-slate-200 text-slate-700"}`} title="چننا — Pick items to filter">
            <Check size={16} /><span className="text-xs">چننا</span>
          </button>
          <BranchSwitcher compact />
          <AdaptiveMenu
            title={t(`nav.${category}`) || "Options"}
            align="end"
            trigger={<button className="flex items-center gap-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg px-3.5 py-2.5 text-[15px] font-medium hover:bg-slate-50 transition-colors" type="button"><MoreVertical size={18} /></button>}
            items={[
              canManage ? { icon: Undo2, label: t("common.undo"), onClick: undo, disabled: !lastAction || undone || restoring } : null,
              canManage ? { icon: Redo2, label: t("common.redo"), onClick: redo, disabled: !lastAction || !undone || restoring } : null,
              canCreateRecords ? { icon: Plus, label: t("category.newItem"), onClick: () => { trackEvent("add_item"); setShowAdd(true); } } : null,
              canManage ? { icon: Images, label: "Bulk Upload Photos", onClick: () => { trackEvent("bulk_photos"); setShowBulkPhotos(true); } } : null,
              { icon: Printer, label: t("category.printAll"), onClick: () => { trackEvent("print_all"); setShowPrintAll(true); } },
              { icon: Star, label: categoryColConfig.hidden.includes("priority") ? t("category.showPriority") : t("category.hidePriority"), onClick: () => { const newHidden = categoryColConfig.hidden.includes("priority") ? categoryColConfig.hidden.filter((h) => h !== "priority") : [...categoryColConfig.hidden, "priority"]; const newCfg = { ...categoryColConfig, hidden: newHidden }; setCategoryColConfig(newCfg); saveCategoryColumns(newCfg); } },
              canDelete ? { icon: Eraser, label: t("category.clearQuantities"), onClick: () => setShowClearConfirm(true), danger: true } : null,
            ]}
          />
        </div>
      </div>

      <div className="relative mb-4">
        <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input type="text" value={filters.search} onChange={(e) => updateFilter("search", e.target.value)} placeholder={t("category.searchName")} className="w-full bg-white border border-slate-200 rounded-xl py-2.5 pr-10 pl-3 text-sm focus:outline-none focus:border-slate-900" />
      </div>

      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 text-center"><p className="text-[13px] text-slate-400 mb-0.5">{t("category.items")}</p><p className="text-lg font-bold font-heading tabular-nums">{filtered.length}</p></div>
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 text-center"><p className="text-[13px] text-slate-400 mb-0.5">{t("category.totalQty")}</p><p className="text-lg font-bold font-heading tabular-nums">{totalQty}</p></div>
        <div className="bg-emerald-50 rounded-xl border border-emerald-200 p-3.5 text-center"><p className="text-[13px] text-emerald-600 mb-0.5">{t("category.totalAmount")}</p><p className="text-lg font-bold font-heading text-emerald-700 tabular-nums">{totalAmount.toLocaleString()}</p></div>
      </div>

      <div className="flex items-center gap-2 mb-3">
        {isMobile ? (
          <>
            <button type="button" onClick={() => setFilterSheetOpen(true)} className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors">
              <SlidersHorizontal size={15} /><span className="text-xs">Filter</span><ChevronDown size={14} className="text-slate-400" />
            </button>
            <Sheet open={filterSheetOpen} onOpenChange={setFilterSheetOpen}>
              <SheetContent side="bottom" className="rounded-t-2xl pb-[env(safe-area-inset-bottom)]">
                <SheetHeader className="pb-2 border-b border-border text-left"><SheetTitle>Filter</SheetTitle></SheetHeader>
                <div className="py-2"><FilterPanel /></div>
              </SheetContent>
            </Sheet>
          </>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors">
                <SlidersHorizontal size={15} /><span className="text-xs">Filter</span><ChevronDown size={14} className="text-slate-400" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64 p-2.5"><FilterPanel /></DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {(pickMode || pickedItems.size > 0) && (
        <div className="flex items-center justify-between gap-2 bg-primary/5 border border-primary/20 rounded-xl px-3 py-2.5 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <Check size={15} className="text-primary shrink-0" />
            <span className="text-sm font-medium text-primary truncate">{pickedItems.size} چنا ہوا</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button onClick={() => setShowPickedOnly((p) => !p)} disabled={pickedItems.size === 0} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-40 ${showPickedOnly ? "bg-primary text-primary-foreground" : "bg-white border border-primary/30 text-primary"}`}>{showPickedOnly ? "سب دیکھیں" : "صرف چنے ہوئے"}</button>
            <button onClick={clearPicks} disabled={pickedItems.size === 0} className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-600 disabled:opacity-40">صاف کریں</button>
          </div>
        </div>
      )}
      <div className="space-y-2">
        {filtered.map((row) => {
          const item = row.item;
          const merged = row.group.length > 1;
          return (
          <div key={row.key} {...rowLongPress(item)} className={`relative cv-auto rounded-xl border p-3.5 cursor-pointer transition-colors ${multiSelectMode && selectedItems.has(item.id) ? "border-emerald-500 ring-2 ring-emerald-400/30" : pickMode && pickedItems.has(item.id) ? "border-primary ring-2 ring-primary/30" : item.bg_color ? "border-transparent hover:brightness-95" : "border-slate-200 bg-white hover:bg-slate-50"}`} style={item.bg_color ? { backgroundColor: item.bg_color } : undefined}>
            {multiSelectMode && selectedItems.has(item.id) && <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow"><Check size={14} /></div>}
            {pickMode && pickedItems.has(item.id) && <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center shadow"><Check size={14} /></div>}
            {pickMode && !pickedItems.has(item.id) && <div className="absolute top-2 right-2 w-6 h-6 rounded-full border-2 border-slate-300 bg-white/70" />}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {showBranchBadge && !merged && <BranchBadge branchId={item.branch_id} branches={sortedBranches} />}
                <p className="text-lg font-bold text-slate-900 truncate text-left">{item.name}</p>
                {showPriority && (item.priority || 0) > 0 && <span className="shrink-0 text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">★ {item.priority}</span>}
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-bold tabular-nums text-slate-900 leading-tight">{row.qty}<span className="text-slate-400 font-normal text-xs"> × Rs {item.price?.toLocaleString()}</span></p>
                <p className="text-sm tabular-nums text-emerald-600 font-semibold leading-tight">Rs {row.amount.toLocaleString()}</p>
              </div>
            </div>
            {merged && (
              <div className="flex items-center gap-2 flex-wrap mt-2">
                <span className="text-[10px] font-bold text-primary uppercase">کل · Total</span>
                {row.group.map((g) => (
                  <span key={g.id} className="flex items-center gap-1 bg-white border border-slate-200 rounded-full pl-0.5 pr-2 py-0.5">
                    <BranchBadge branchId={g.branch_id} branches={sortedBranches} />
                    <span className="text-[11px] font-bold tabular-nums text-slate-700">{g.total_quantity || 0}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
          );
        })}
        {filtered.length === 0 && (<div className="text-center text-slate-400 text-sm py-10">{t("category.noItems")}</div>)}
        {filtered.length > 0 && (
          <div className="flex items-center justify-between bg-slate-50 rounded-xl border border-slate-200 px-3.5 py-3 font-bold">
            <span className="text-slate-900">{t("category.total")}</span>
            <div className="flex items-center gap-4 text-sm tabular-nums">
              <span className="text-slate-500">{totalQty}</span>
              <span className="text-emerald-600">{totalAmount.toLocaleString()}</span>
            </div>
          </div>
        )}
      </div>
      <AddItemDialog open={showAdd} onOpenChange={setShowAdd} category={catKey} />
      <ConfirmDialog open={showClearConfirm} onOpenChange={setShowClearConfirm} title={t("category.clearQuantities")} message={t("category.clearConfirm")} confirmLabel={t("common.confirm")} onConfirm={handleClearCategoryQuantities} />
      <BulkPrintDialog open={showPrintAll} onOpenChange={setShowPrintAll} items={filtered.map((r) => r.item)} category={catKey} />
      <BulkPhotoUpload open={showBulkPhotos} onOpenChange={setShowBulkPhotos} items={filtered.map((r) => r.item)} />
      <MultiSelectBar count={selectedItems.size} onDelete={canDelete ? handleBulkDeleteItems : null} onClear={handleBulkClearItems} onCancel={cancelMultiSelect} />
      <ActionSheet
        open={!!sheetItem}
        onClose={() => setSheetItem(null)}
        title={sheetItem?.name || ""}
        subtitle={sheetItem ? `${sheetItem.total_quantity || 0} in stock · Rs ${(sheetItem.total_amount || 0).toLocaleString()}` : ""}
        items={sheetItem ? [
          { icon: Eye, label: "View / Edit", onClick: () => navigate(`/item/${sheetItem.id}`) },
          { icon: ShoppingBag, label: "New Order", onClick: () => navigate("/orders/new") },
          { icon: ShoppingCart, label: "Shopping List", onClick: () => navigate("/shopping") },
          { icon: Receipt, label: "Generate Bill", onClick: () => navigate("/bill") },
        ] : []}
      />
    </div>
  );
}