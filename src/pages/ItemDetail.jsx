import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";

import { base44 } from "@/api/base44Client";
import { Plus, ScanLine, Check } from "lucide-react";
import { getColorsForCategory, getColorBg, getContrastTextColor } from "@/lib/colors";
import { loadSettings, DEFAULT_SETTINGS } from "@/lib/settings";
import { useLanguage } from "@/lib/i18n";
import { useBranch } from "@/lib/branchContext";
import { useAppMode } from "@/lib/appMode";
import { useViewMode } from "@/lib/viewMode";
import PeshawarColorCell from "@/components/stock/PeshawarColorCell";
import { useToast } from "@/components/ui/use-toast";
import ColorQuantityCell from "@/components/stock/ColorQuantityCell";
import PrintShareDialog from "@/components/stock/PrintShareDialog";
import ColorScanDialog from "@/components/stock/ColorScanDialog";
import ImageMarkerDialog from "@/components/stock/ImageMarkerDialog";
import ItemDetailPanel from "@/components/stock/ItemDetailPanel";
import { groupItemsAcrossBranches } from "@/lib/combinedPurchase";
import ItemInfoBar from "@/components/stock/ItemInfoBar";
import ColorTableView from "@/components/stock/ColorTableView";
import ColorSlideshow from "@/components/stock/ColorSlideshow";
import Color3DCarousel from "@/components/stock/Color3DCarousel";
import useLimitEdit from "@/components/stock/useLimitEdit";
import { getDefaultViewMode, setDefaultViewMode } from "@/components/dashboard/DashboardQuickActions";
import VoiceEntryBar from "@/components/stock/VoiceEntryBar";
import EditItemDialog from "@/components/stock/EditItemDialog";
import CopyColorsDialog from "@/components/stock/CopyColorsDialog";
import PasteColorsDialog from "@/components/stock/PasteColorsDialog";
import ConfirmDialog from "@/components/stock/ConfirmDialog";
import MultiSelectBar from "@/components/stock/MultiSelectBar";
import BarcodeLabel from "@/components/barcode/BarcodeLabel";
import { getLayoutConfig, getMenuLayout } from "@/lib/layoutConfig";
import { trackEvent } from "@/lib/analytics";
import { copyColors, getClipboard } from "@/lib/colorClipboard";
import { useSwipe } from "@/lib/useSwipe";
import { cacheItems, getCachedItem, getCachedItemsByCategory, updateCachedItem, markDirty, clearDirty, isDirty } from "@/lib/offlineCache";
import { extractStructuralFields, propagateItemToBranches, propagateColorBgToCategory, propagateColorRenameToCategory, propagateColorAddToCategory, propagateColorRemoveToCategory } from "@/lib/branchSync";
import { queuePurchase } from "@/lib/purchaseQueue";
import { db } from "@/lib/offlineDb";

import BranchSwitcher from "@/components/stock/BranchSwitcher";
import ValuableVoiceCount from "@/components/stock/ValuableVoiceCount";
import BranchBadge from "@/components/stock/BranchBadge";
import { playItemShiftTune } from "@/lib/shortTune";
import { usePermissions } from "@/lib/roles";

const categoryLabels = { LACE: "Lace", DAHGA: "Dahga", PEARL: "Pearl" };
const categoryPaths = { LACE: "/lace", DAHGA: "/dahga", PEARL: "/pearl" };

const dedupColors = (colors) => {
  const seen = new Set();
  const result = [];
  for (const c of colors) {
    if (!seen.has(c)) { seen.add(c); result.push(c); }
  }
  return result;
};

export default function ItemDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useLanguage();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [colorState, setColorState] = useState({ quantities: {}, limits: {}, colorBgColors: {}, colorTextColors: {}, extraColors: [] });
  const [imageUrl, setImageUrl] = useState("");
  const [newColorName, setNewColorName] = useState("");
  const [showPrint, setShowPrint] = useState(false);
  const [showScan, setShowScan] = useState(false);
  const [showMarkerDialog, setShowMarkerDialog] = useState(false);
  const [colorMarkers, setColorMarkers] = useState({});
  const [showBarcode, setShowBarcode] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showCopyColors, setShowCopyColors] = useState(false);
  const [showPasteColors, setShowPasteColors] = useState(false);
  const [viewMode, setViewMode] = useState(() => { const v = getDefaultViewMode(); return v === "gallery" ? "card" : v; });
  const [slideIndex, setSlideIndex] = useState(0);
  const [focusedIndex, setFocusedIndex] = useState(null);
  const [saveStatus, setSaveStatus] = useState("saved");
  const [siblingItems, setSiblingItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [layoutConfig, setLayoutConfig] = useState(getLayoutConfig());
  const [menuConfig] = useState(getMenuLayout());
  const [copyToOthers, setCopyToOthers] = useState(false);
  const [highlightedColor, setHighlightedColor] = useState(null);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedColors, setSelectedColors] = useState(new Set());
  const highlightTimerRef = useRef(null);
  const [entryMethod, setEntryMethodState] = useState(() => { try { return localStorage.getItem("entry_method") || "keyboard"; } catch { return "keyboard"; } });
  const [buttonStep, setButtonStep] = useState(() => { try { return Number(localStorage.getItem("button_step")) || 1; } catch { return 1; } });
  const setEntryMode = (m) => { setEntryMethodState(m); try { localStorage.setItem("entry_method", m); } catch {} };
  const updateButtonStep = (v) => { const n = Number(v) || 1; setButtonStep(n); try { localStorage.setItem("button_step", String(n)); } catch {} };
  const { getBranchQuery, matchesBranch, selectedBranches, getActiveBranchId, isMasterBranch } = useBranch();
  const { canManage } = usePermissions();
  // Structural edits (name, price, colors, etc.) require Branch No 1 AND admin role.
  // Staff can only add quantities — never edit structure.
  const canEditStructure = isMasterBranch() && canManage;
  const { mode } = useAppMode();
  const isPeshawar = mode === "peshawar";
  const { mode: stockViewMode } = useViewMode();
  const [controlsCollapsed, setControlsCollapsed] = useState(true);
  const [voiceCountActive, setVoiceCountActive] = useState(false);
  const [branches, setBranches] = useState([]);
  const [copies, setCopies] = useState([]);

  const historyRef = useRef([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const inputRefs = useRef([]);
  const focusedIndexRef = useRef(null);
  const advanceTimerRef = useRef(null);
  const saveTimerRef = useRef(null);
  const voiceBarRef = useRef(null);
  const manualVoiceTimerRef = useRef(null);
  const latestRef = useRef({});
  const volumeKeyHandlerRef = useRef(null);
  const mountedRef = useRef(true);

  const baseColors = item ? getColorsForCategory(item.category) : [];

  const allColors = useMemo(() => dedupColors([...baseColors, ...colorState.extraColors]).filter((c) => !(item?.removed_colors || []).includes(c)), [baseColors, colorState.extraColors, item]);

  const displayColors = useMemo(() => {
    if (stockViewMode === "valuable") {
      return allColors
        .filter((c) => (Number(colorState.quantities[c]) || 0) > 0)
        .sort((a, b) => (Number(colorState.quantities[b]) || 0) - (Number(colorState.quantities[a]) || 0));
    }
    return allColors;
  }, [allColors, stockViewMode, colorState.quantities]);
  const searchedColors = useMemo(() => {
    return searchQuery ? displayColors.filter((c) => c.includes(searchQuery)) : displayColors;
  }, [displayColors, searchQuery]);
  const currentItemIndex = siblingItems.findIndex((i) => i.id === id || (i.ids || []).includes(id));
  const nextItem = currentItemIndex >= 0 && currentItemIndex < siblingItems.length - 1 ? siblingItems[currentItemIndex + 1] : null;
  const prevItem = currentItemIndex > 0 ? siblingItems[currentItemIndex - 1] : null;

  const sortedBranches = useMemo(() => [...branches].sort((a, b) => (a.name || "").localeCompare(b.name || "")), [branches]);
  const showBranchBadge = selectedBranches.length === 0;

  // All Branches mode: pull in this same product from the other shops so the
  // colour quantities can be added up (one shop 5 + other shop 3 = 8).
  const allBranchesView = selectedBranches.length === 0 && branches.length > 1;

  useEffect(() => {
    if (!item || !allBranchesView) { setCopies([]); return; }
    let mounted = true;
    base44.entities.StockItem.filter({ category: item.category, name: item.name }, "sort_order", 50)
      .then((raw) => { const list = Array.isArray(raw) ? raw : (raw && raw.items) || []; if (mounted) setCopies(list.filter((i) => i.id !== item.id)); })
      .catch(() => {});
    return () => { mounted = false; };
  }, [item?.id, item?.category, item?.name, allBranchesView]);

  // All Branches: same old colour cells, but every colour's number is the total
  // of all shops (shop 1 ka 5 + shop 2 ka 3 = 8).
  const mergedView = allBranchesView && copies.length > 0;

  const mergedQuantities = useMemo(() => {
    if (!mergedView) return colorState.quantities;
    const q = { ...colorState.quantities };
    for (const c of copies) {
      for (const [color, v] of Object.entries(c.color_quantities || {})) {
        q[color] = (Number(q[color]) || 0) + (Number(v) || 0);
      }
    }
    return q;
  }, [mergedView, copies, colorState.quantities]);

  const mergedColors = useMemo(() => {
    if (!mergedView) return searchedColors;
    const extra = copies.flatMap((c) => [...Object.keys(c.color_quantities || {}), ...(c.custom_colors || [])]);
    let list = dedupColors([...allColors, ...extra]).filter((c) => !(item?.removed_colors || []).includes(c));
    // Same sorting as a single branch, only on the summed numbers (Valuable = zyada upar, kam neeche).
    if (stockViewMode === "valuable") {
      list = list
        .filter((c) => (Number(mergedQuantities[c]) || 0) > 0)
        .sort((a, b) => (Number(mergedQuantities[b]) || 0) - (Number(mergedQuantities[a]) || 0));
    }
    return searchQuery ? list.filter((c) => c.includes(searchQuery)) : list;
  }, [mergedView, searchedColors, allColors, copies, item, searchQuery, stockViewMode, mergedQuantities]);

  const viewColors = mergedView ? mergedColors : searchedColors;
  const viewQuantities = mergedView ? mergedQuantities : colorState.quantities;

  // Limit editing flow: triple-click to unlock, Enter saves + jumps to next colour.
  const limitEdit = useLimitEdit(viewColors, { onActiveColor: (c) => { const idx = viewColors.indexOf(c); if (idx < 0) return; if (viewMode === "slideshow" || viewMode === "carousel3d") setSlideIndex(idx); else setFocusedIndex(idx); } });

  latestRef.current = { focusedIndex: focusedIndexRef.current, viewMode, slideIndex, displayColors: searchedColors, colorState, imageUrl, item, id, nextItem, prevItem, settings, isPeshawar, stockViewMode, allColors, isListening };

  const buildItemUrl = (itemId) => `/item/${itemId}`;

  const totalQty = mergedView
    ? viewColors.reduce((s, c) => s + (Number(viewQuantities[c]) || 0), 0)
    : Object.values(colorState.quantities).reduce((s, v) => s + (Number(v) || 0), 0);
  const totalAmount = totalQty * (item?.price || 0);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    trackEvent("page_view_item");
    loadSettings().then(setSettings);
    db.Branch.list("sort_order", 50).then(setBranches).catch(() => {});
    // Instant load from cache (works offline)
    const cached = getCachedItem(id);
    if (cached) {
      const ci = { quantities: cached.color_quantities || {}, limits: cached.color_limits || {}, colorBgColors: cached.color_bg_colors || {}, colorTextColors: cached.color_text_colors || {}, extraColors: cached.custom_colors || [] };
      setItem(cached); setColorState(ci); setImageUrl(cached.image_url || ""); setColorMarkers(cached.color_markers || {});
      historyRef.current = [ci]; setHistoryIndex(0); setCanUndo(false); setCanRedo(false); setSlideIndex(0); setLoading(false);
    }
    // Fetch fresh from server
    base44.entities.StockItem.get(id).then((data) => {
      if (!mounted) return;
      if (!isDirty(id)) {
        const di = { quantities: data.color_quantities || {}, limits: data.color_limits || {}, colorBgColors: data.color_bg_colors || {}, colorTextColors: data.color_text_colors || {}, extraColors: data.custom_colors || [] };
        setItem(data); setColorState(di); setImageUrl(data.image_url || ""); setColorMarkers(data.color_markers || {});
        historyRef.current = [di]; setHistoryIndex(0); setCanUndo(false); setCanRedo(false); setSlideIndex(0); setLoading(false);
      }
      cacheItems([data]);
    }).catch(() => {
      // Offline — keep cached data
      if (!cached) setLoading(false);
    });
    return () => { mounted = false; };
  }, [id, selectedBranches]);

  // Load sibling items only when category changes (not on every item navigation)
  useEffect(() => {
    if (!item?.category) return;
    let mounted = true;
    const sortSibs = (arr) => {
      if (stockViewMode === "valuable") {
        return arr
          .filter((i) => (i.total_quantity || 0) > 0)
          .sort((a, b) => (b.total_amount || 0) - (a.total_amount || 0));
      }
      return [...arr].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    };
    // When "صرف چنے ہوئے" is active on the category page, only navigate through picked items
    const pickedIds = (() => {
      try {
        if (sessionStorage.getItem(`showPickedOnly_${item.category}`) !== "1") return null;
        const s = sessionStorage.getItem(`picked_${item.category}`);
        return s ? new Set(JSON.parse(s)) : null;
      } catch { return null; }
    })();
    const applyPicks = (arr) => pickedIds ? arr.filter((i) => pickedIds.has(i.id)) : arr;
    // All Branches: one entry per product (shop copies summed) so "next item" walks
    // the list exactly like a single branch — Valuable = biggest amount first.
    const mergeSiblings = (arr) => allBranchesView
      ? groupItemsAcrossBranches(arr).map((g) => {
          const head = g.items.find((i) => !i.master_item_id) || g.items[0];
          return { ...head, ids: g.items.map((i) => i.id), total_quantity: g.items.reduce((s, i) => s + (i.total_quantity || 0), 0), total_amount: g.items.reduce((s, i) => s + (i.total_amount || 0), 0) };
        })
      : arr;
    const prepare = (arr) => sortSibs(mergeSiblings(applyPicks(arr)));
    const cachedSibs = getCachedItemsByCategory(item.category);
    if (cachedSibs.length) {
      setSiblingItems(prepare(matchesBranch ? cachedSibs.filter(matchesBranch) : cachedSibs));
    }
    const sibQuery = { ...getBranchQuery(), category: item.category };
    base44.entities.StockItem.filter(sibQuery, "sort_order", 500).then((raw) => {
      const items = Array.isArray(raw) ? raw : (raw && raw.items) || [];
      if (!mounted) return;
      setSiblingItems(prepare(matchesBranch ? items.filter(matchesBranch) : items));
      cacheItems(items);
    });
    return () => { mounted = false; };
  }, [item?.category, selectedBranches, stockViewMode, allBranchesView, branches.length]);

  useEffect(() => { if (slideIndex > searchedColors.length - 1) setSlideIndex(Math.max(0, searchedColors.length - 1)); }, [searchedColors.length, slideIndex]);

  const updateState = (newState) => {
    setColorState(newState);
    const h = historyRef.current; h.splice(historyIndex + 1); h.push(newState);
    setHistoryIndex(h.length - 1); setCanUndo(h.length > 1); setCanRedo(false);
    if (item?.id) { updateCachedItem(item.id, buildUpdates(newState, imageUrl, item)); markDirty(item.id); }
    scheduleSave();
  };

  const undo = () => {
    if (historyIndex > 0) { const ni = historyIndex - 1; setHistoryIndex(ni); setColorState(historyRef.current[ni]); setCanUndo(ni > 0); setCanRedo(true); scheduleSave(); }
  };
  const redo = () => {
    if (historyIndex < historyRef.current.length - 1) { const ni = historyIndex + 1; setHistoryIndex(ni); setColorState(historyRef.current[ni]); setCanUndo(true); setCanRedo(ni < historyRef.current.length - 1); scheduleSave(); }
  };

  const buildUpdates = (cs, iu, it) => {
    const { quantities, limits, colorBgColors, colorTextColors, extraColors } = cs;
    const cleanQty = {}; for (const [k, v] of Object.entries(quantities)) { if (v !== "" && v !== undefined && v !== null) { const n = Number(v); if (!isNaN(n) && n >= 0) cleanQty[k] = n; } }
    const cleanLimits = {}; for (const [k, v] of Object.entries(limits)) { if (Number(v) > 0) cleanLimits[k] = Number(v); }
    const finalQty = Object.values(cleanQty).reduce((s, v) => s + v, 0);
    return { color_quantities: cleanQty, color_limits: cleanLimits, color_bg_colors: colorBgColors, color_text_colors: colorTextColors, total_quantity: finalQty, total_amount: finalQty * (it?.price || 0), custom_colors: extraColors, image_url: iu };
  };
  const scheduleSave = () => { setSaveStatus("pending"); if (saveTimerRef.current) clearTimeout(saveTimerRef.current); saveTimerRef.current = setTimeout(() => doSave(), 400); };
  const flushSave = () => { if (saveTimerRef.current) { clearTimeout(saveTimerRef.current); saveTimerRef.current = null; } doSave(); };
  const doSave = async () => {
    const { colorState: cs, imageUrl: iu, item: it, id: itemId } = latestRef.current;
    if (!it) return; if (mountedRef.current) setSaveStatus("saving");
    const updates = buildUpdates(cs, iu, it);
    updateCachedItem(itemId, updates);
    try {
      await base44.entities.StockItem.update(itemId, updates);
      clearDirty(itemId);
      if (mountedRef.current) setSaveStatus("saved");
      // Propagate structural fields to copies on other branches (master → slaves)
      if (canEditStructure && !it.master_item_id) {
        const structural = extractStructuralFields({ ...it, ...updates });
        propagateItemToBranches(itemId, structural);
      }
    } catch (e) { markDirty(itemId); if (mountedRef.current) setSaveStatus(navigator.onLine ? "error" : "saved"); }
  };

  const clearAdvanceTimer = () => { if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current); };
  const resetAdvanceTimer = (skipFilled = true) => {
    clearAdvanceTimer();
    if (latestRef.current.stockViewMode === "valuable") return;
    advanceTimerRef.current = setTimeout(() => advance(undefined, skipFilled), settings.auto_advance_delay || 800);
  };
  const advance = (explicitIndex, skipFilled = true) => {
    clearAdvanceTimer();
    const cur = latestRef.current;
    // In voice mode, delegate advancement to the VoiceEntryBar so manual entry / Enter
    // also flows through the voice conversation (asks the next color).
    if (cur.isListening) {
      const ci = explicitIndex ?? cur.focusedIndex;
      if (ci != null && cur.displayColors[ci]) {
        const color = cur.displayColors[ci];
        const num = Number(cur.colorState.quantities[color]) || 0;
        voiceBarRef.current?.processManualAnswer(color, num);
      }
      return;
    }
    if (cur.viewMode === "slideshow" || cur.viewMode === "carousel3d") {
      if (cur.slideIndex < cur.displayColors.length - 1) setSlideIndex((p) => p + 1);
      else if (cur.nextItem) { if (cur.stockViewMode !== "valuable") playItemShiftTune(); navigate(buildItemUrl(cur.nextItem.id), { replace: true }); }
      return;
    }
    const ci = explicitIndex ?? cur.focusedIndex;
    const startFrom = ci == null ? -1 : ci;
    const colors = cur.displayColors;
    let nextIdx = -1;
    if (skipFilled) {
      for (let i = startFrom + 1; i < colors.length; i++) {
        const q = Number(cur.colorState.quantities[colors[i]]) || 0;
        if (q === 0) { nextIdx = i; break; }
      }
      if (nextIdx < 0) {
        for (let i = 0; i < startFrom && i < colors.length; i++) {
          const q = Number(cur.colorState.quantities[colors[i]]) || 0;
          if (q === 0) { nextIdx = i; break; }
        }
      }
    } else {
      nextIdx = startFrom + 1 < colors.length ? startFrom + 1 : -1;
    }
    if (nextIdx >= 0) {
      focusedIndexRef.current = nextIdx;
      setFocusedIndex(nextIdx);
      setHighlightedColor(colors[nextIdx]);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(() => setHighlightedColor(null), 1800);
      requestAnimationFrame(() => {
        const el = inputRefs.current[nextIdx];
        if (el) { try { el.focus({ preventScroll: false }); el.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) {} }
      });
    } else {
      if (cur.nextItem) { if (cur.stockViewMode !== "valuable") playItemShiftTune(); navigate(buildItemUrl(cur.nextItem.id), { replace: true }); }
    }
  };

  const handleColorChange = (color, value) => {
    // All Branches is a total view — counting belongs to one shop.
    if (mergedView) { toast({ title: "Total view — qty badalne ke liye branch chunein", duration: 1800 }); return; }
    updateState({ ...colorState, quantities: { ...colorState.quantities, [color]: value === "" ? "" : Number(value) || 0 } });
    if (isListening) {
      // Voice mode: feed manual typing into the voice flow after a short debounce
      clearAdvanceTimer();
      if (manualVoiceTimerRef.current) clearTimeout(manualVoiceTimerRef.current);
      if (value !== "") {
        manualVoiceTimerRef.current = setTimeout(() => {
          voiceBarRef.current?.processManualAnswer(color, Number(value) || 0);
        }, 700);
      }
    } else {
      if (value !== "") resetAdvanceTimer(true);
      else clearAdvanceTimer();
    }
  };
  const handleClearColor = (color) => {
    if (mergedView) { toast({ title: "Total view — qty badalne ke liye branch chunein", duration: 1800 }); return; }
    const clearedQty = Number(colorState.quantities[color]) || 0;
    const newQuantities = { ...colorState.quantities, [color]: "" };
    updateState({ ...colorState, quantities: newQuantities });
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (clearedQty > 0 && item) {
      const price = Number(item.price) || 0;
      queuePurchase({
        item_name: item.name,
        item_id: item.id,
        category: item.category,
        color,
        qty: clearedQty,
        price,
        total_amount: clearedQty * price,
        branch_id: item.branch_id || getActiveBranchId() || "",
      });
    }
  };
  const handlePeshawarToggle = (color) => {
    const current = Number(colorState.quantities[color]) || 0;
    updateState({ ...colorState, quantities: { ...colorState.quantities, [color]: current > 0 ? "0" : "1" } });
  };
  const handleVoiceEntry = (color, num) => {
    if (mergedView) { toast({ title: "Total view — qty badalne ke liye branch chunein", duration: 1800 }); return; }
    trackEvent("voice_entry");
    clearAdvanceTimer();
    updateState({ ...colorState, quantities: { ...colorState.quantities, [color]: String(num) } });
  };
  // VoiceEntryBar calls this whenever it moves to a new color — we highlight + scroll to it
  // so the list advances exactly like manual mode.
  const handleVoiceCurrentColor = (color, idx) => {
    if (!color) return;
    focusedIndexRef.current = idx;
    setFocusedIndex(idx);
    setHighlightedColor(color);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setHighlightedColor(null), 1800);
    // Match the active view mode so the asked color comes into view exactly like manual entry
    const cur = latestRef.current;
    if (cur.viewMode === "slideshow" || cur.viewMode === "carousel3d") {
      setSlideIndex(idx);
    } else {
      requestAnimationFrame(() => {
        const el = inputRefs.current[idx];
        if (el) { try { el.focus({ preventScroll: false }); el.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) {} }
      });
    }
  };
  const handleLimitChange = (color, value) => {
    if (!canEditStructure) { toast({ title: "Branch No 1 se edit karein", duration: 1500 }); return; }
    updateState({ ...colorState, limits: { ...colorState.limits, [color]: value === "" ? "" : Number(value) || 0 } });
  };
  const handleBgColorChange = (color, value) => {
    if (!canEditStructure) { toast({ title: "Branch No 1 se edit karein", duration: 1500 }); return; }
    const next = { ...colorState.colorBgColors }; if (value) next[color] = value; else delete next[color];
    updateState({ ...colorState, colorBgColors: next });
    if (item?.category) propagateColorBgToCategory(item.category, color, "color_bg_colors", value);
  };
  const handleTextColorChange = (color, value) => {
    if (!canEditStructure) { toast({ title: "Branch No 1 se edit karein", duration: 1500 }); return; }
    const next = { ...colorState.colorTextColors }; if (value) next[color] = value; else delete next[color];
    updateState({ ...colorState, colorTextColors: next });
    if (item?.category) propagateColorBgToCategory(item.category, color, "color_text_colors", value);
  };
  const handleImageChange = (url) => {
    if (!canEditStructure) { toast({ title: "Branch No 1 se edit karein", duration: 1500 }); return; }
    setImageUrl(url); if (item?.id) { updateCachedItem(item.id, { image_url: url }); markDirty(item.id); } scheduleSave();
  };
  const handleMarkersChange = (markers) => {
    if (!canEditStructure) { toast({ title: "Branch No 1 se edit karein", duration: 1500 }); return; }
    setColorMarkers(markers); if (item?.id) { setItem((p) => ({ ...p, color_markers: markers })); updateCachedItem(item.id, { color_markers: markers }); base44.entities.StockItem.update(item.id, { color_markers: markers }).catch(() => {}); if (canEditStructure) propagateItemToBranches(item.id, { color_markers: markers }); }
  };
  const markerCount = Object.values(colorMarkers).reduce((s, arr) => s + (arr?.length || 0), 0);

  const handleAddColor = async () => {
    const name = newColorName.trim(); if (!name) return;
    if (!canEditStructure) { toast({ title: "Branch No 1 se edit karein", duration: 1500 }); return; }
    trackEvent("add_color");
    // If color was previously removed, un-remove it
    if ((item?.removed_colors || []).includes(name)) {
      const nextRemoved = (item.removed_colors || []).filter((c) => c !== name);
      setItem((p) => ({ ...p, removed_colors: nextRemoved }));
      updateCachedItem(id, { removed_colors: nextRemoved });
      base44.entities.StockItem.update(id, { removed_colors: nextRemoved }).catch(() => {});
      if (!baseColors.includes(name)) {
        updateState({ ...colorState, extraColors: [...colorState.extraColors, name] });
      }
      setNewColorName("");
      if (copyToOthers && item?.category) { propagateColorAddToCategory(item.category, name); toast({ title: t("item.colorAddedToAll"), duration: 1500 }); }
      return;
    }
    if ([...baseColors, ...colorState.extraColors].includes(name)) { toast({ title: "This color already exists", variant: "destructive" }); return; }
    updateState({ ...colorState, extraColors: [...colorState.extraColors, name] }); setNewColorName("");
    if (copyToOthers && item?.category) { propagateColorAddToCategory(item.category, name); toast({ title: t("item.colorAddedToAll"), duration: 1500 }); }
  };
  const handleRenameColor = (oldName, newName) => {
    if (!canEditStructure) { toast({ title: "Branch No 1 se edit karein", duration: 1500 }); return; }
    const trimmedNew = (newName || "").trim();
    if (!trimmedNew || oldName === trimmedNew) return;
    const allActive = [...baseColors, ...colorState.extraColors].filter((c) => !(item?.removed_colors || []).includes(c));
    if (allActive.includes(trimmedNew)) { toast({ title: "This name already exists", variant: "destructive" }); return; }
    const rename = (obj) => { if (!(oldName in obj)) return obj; const n = {}; for (const [k, v] of Object.entries(obj)) { n[k === oldName ? trimmedNew : k] = v; } return n; };
    const isBaseColor = baseColors.includes(oldName);
    let newExtra = colorState.extraColors.map((c) => c === oldName ? trimmedNew : c);
    if (isBaseColor) {
      const nextRemoved = [...new Set([...(item.removed_colors || []), oldName])];
      setItem((p) => ({ ...p, removed_colors: nextRemoved }));
      updateCachedItem(id, { removed_colors: nextRemoved });
      base44.entities.StockItem.update(id, { removed_colors: nextRemoved }).catch(() => {});
      newExtra = [...new Set([...newExtra, trimmedNew])];
    }
    updateState({ ...colorState, quantities: rename(colorState.quantities), limits: rename(colorState.limits), colorBgColors: rename(colorState.colorBgColors), colorTextColors: rename(colorState.colorTextColors), extraColors: newExtra });
    if (item?.category) propagateColorRenameToCategory(item.category, oldName, trimmedNew);
  };
  const handleStepChange = (color, value) => {
    if (!canEditStructure) { toast({ title: "Branch No 1 se edit karein", duration: 1500 }); return; }
    const next = { ...(item.color_steps || {}) };
    if (value && Number(value) > 0) next[color] = Number(value); else delete next[color];
    setItem((p) => ({ ...p, color_steps: next }));
    updateCachedItem(id, { color_steps: next });
    base44.entities.StockItem.update(id, { color_steps: next }).catch(() => {});
    propagateItemToBranches(id, { color_steps: next });
  };
  const handleRemoveColor = (color) => {
    if (!canEditStructure) { toast({ title: "Branch No 1 se edit karein", duration: 1500 }); return; }
    const fo = (obj) => { const n = { ...obj }; delete n[color]; return n; };
    updateState({ ...colorState, extraColors: colorState.extraColors.filter((c) => c !== color), quantities: fo(colorState.quantities), limits: fo(colorState.limits), colorBgColors: fo(colorState.colorBgColors), colorTextColors: fo(colorState.colorTextColors) });
    const nextRemoved = [...(item.removed_colors || []), color];
    setItem((p) => ({ ...p, removed_colors: nextRemoved }));
    updateCachedItem(id, { removed_colors: nextRemoved });
    base44.entities.StockItem.update(id, { removed_colors: nextRemoved }).catch(() => {});
    if (item?.category) propagateColorRemoveToCategory(item.category, color);
  };
  const handleScanApply = (scannedQuantities) => {
    trackEvent("scan_applied");
    updateState({ ...colorState, quantities: { ...colorState.quantities, ...scannedQuantities } });
    toast({ title: t("scan.title"), description: `${Object.keys(scannedQuantities).length}` });
  };
  const handleEditSaved = (updated) => {
    if (updated._deleted) { const catPath = categoryPaths[item.category] || `/category/${item.category}`; navigate(catPath); return; }
    setItem((p) => ({ ...p, ...updated })); setSiblingItems((prev) => prev.map((i) => i.id === updated.id ? { ...i, ...updated } : i)); updateCachedItem(updated.id, updated);
    if (canEditStructure) { const structural = extractStructuralFields(updated); propagateItemToBranches(updated.id, structural); }
  };
  const handleClearQuantities = () => {
    updateState({ ...colorState, quantities: {} });
    toast({ title: t("item.quantitiesCleared"), duration: 1500 });
  };
  const handleCopyColors = () => setShowCopyColors(true);
  const handleCopyColorsConfirm = (selectedColors) => {
    trackEvent("copy_colors", { count: selectedColors.length });
    copyColors({ color_bg_colors: colorState.colorBgColors, color_text_colors: colorState.colorTextColors, custom_colors: colorState.extraColors, name: item.name }, selectedColors);
    toast({ title: t("item.colorsCopied"), duration: 1500 });
  };
  const handlePasteColors = () => setShowPasteColors(true);
  const handlePasteColorsConfirm = async (target) => {
    if (!canEditStructure) { toast({ title: "Branch No 1 se edit karein", duration: 1500 }); return; }
    trackEvent("paste_colors", { target });
    const clip = getClipboard();
    if (!clip) { toast({ title: t("item.noClipboard"), variant: "destructive" }); return; }
    if (target === "this") {
      updateState({ ...colorState, colorBgColors: { ...colorState.colorBgColors, ...clip.color_bg_colors }, colorTextColors: { ...colorState.colorTextColors, ...clip.color_text_colors }, extraColors: [...new Set([...colorState.extraColors, ...(clip.custom_colors || [])])] });
      toast({ title: t("item.colorsPasted"), description: clip.sourceName, duration: 1500 });
    } else {
      try {
        const updates = siblingItems.map((i) => ({ id: i.id, color_bg_colors: { ...(i.color_bg_colors || {}), ...clip.color_bg_colors }, color_text_colors: { ...(i.color_text_colors || {}), ...clip.color_text_colors }, custom_colors: [...new Set([...(i.custom_colors || []), ...(clip.custom_colors || [])])] }));
        await base44.entities.StockItem.bulkUpdate(updates);
        toast({ title: `Pasted to all items (${siblingItems.length})`, duration: 1500 });
      } catch (e) {}
    }
  };
  const handleFocusIndex = (index) => { focusedIndexRef.current = index; setFocusedIndex(index); clearAdvanceTimer(); };
  const handleViewModeChange = (mode) => { trackEvent("view_mode", { mode }); setViewMode(mode); };
  const handleLongPressColor = (color) => { if (!multiSelectMode) { setMultiSelectMode(true); setSelectedColors(new Set([color])); } else toggleSelectColor(color); };
  const toggleSelectColor = (color) => setSelectedColors((prev) => { const next = new Set(prev); if (next.has(color)) next.delete(color); else next.add(color); return next; });
  const handleBulkDeleteColors = () => {
    if (!canEditStructure) { toast({ title: "Branch No 1 se edit karein", duration: 1500 }); setMultiSelectMode(false); setSelectedColors(new Set()); return; }
    const count = selectedColors.size;
    if (count === 0) { setMultiSelectMode(false); return; }
    const toRemove = Array.from(selectedColors);
    const fo = (obj) => { const n = { ...obj }; toRemove.forEach((c) => delete n[c]); return n; };
    updateState({ ...colorState, extraColors: colorState.extraColors.filter((c) => !selectedColors.has(c)), quantities: fo(colorState.quantities), limits: fo(colorState.limits), colorBgColors: fo(colorState.colorBgColors), colorTextColors: fo(colorState.colorTextColors) });
    const nextRemoved = [...new Set([...(item.removed_colors || []), ...toRemove])];
    setItem((p) => ({ ...p, removed_colors: nextRemoved }));
    updateCachedItem(id, { removed_colors: nextRemoved });
    base44.entities.StockItem.update(id, { removed_colors: nextRemoved }).catch(() => {});
    if (item?.category) toRemove.forEach((c) => propagateColorRemoveToCategory(item.category, c));
    setMultiSelectMode(false); setSelectedColors(new Set());
    toast({ title: `${count} colors removed`, duration: 1500 });
  };
  const handleBulkClearColors = () => { const count = selectedColors.size; selectedColors.forEach((color) => handleClearColor(color)); setMultiSelectMode(false); setSelectedColors(new Set()); toast({ title: `${count} colors cleared`, duration: 1500 }); };
  const cancelMultiSelect = () => { setMultiSelectMode(false); setSelectedColors(new Set()); };

  const handleBack = () => navigate(-1);


  const handlePrev = () => {
    trackEvent("item_prev");
    if (prevItem) { if (stockViewMode !== "valuable") playItemShiftTune(); navigate(buildItemUrl(prevItem.id), { replace: true }); }
    else toast({ title: "This is the first item", duration: 1200 });
  };
  const handleNext = () => {
    trackEvent("item_next");
    if (nextItem) { if (stockViewMode !== "valuable") playItemShiftTune(); navigate(buildItemUrl(nextItem.id), { replace: true }); }
    else toast({ title: "This is the last item", duration: 1200 });
  };

  const handlePrevItem = () => {
    trackEvent("item_prev");
    if (prevItem) { if (stockViewMode !== "valuable") playItemShiftTune(); navigate(buildItemUrl(prevItem.id), { replace: true }); }
    else toast({ title: "This is the first item", duration: 1200 });
  };
  const handleNextItem = () => {
    trackEvent("item_next");
    if (nextItem) { if (stockViewMode !== "valuable") playItemShiftTune(); navigate(buildItemUrl(nextItem.id), { replace: true }); }
    else toast({ title: "This is the last item", duration: 1200 });
  };
  const handleJumpToItem = (itemId) => {
    if (stockViewMode !== "valuable") playItemShiftTune();
    navigate(buildItemUrl(itemId), { replace: true });
  };

  const changeQuantity = (direction, stepOverride) => {
    const { displayColors: dc, colorState: cs, viewMode: vm, slideIndex: si, settings: st, item: it } = latestRef.current;
    let colorIndex;
    if (vm === "slideshow" || vm === "carousel3d") colorIndex = si;
    else { colorIndex = focusedIndexRef.current; if (colorIndex == null) return; }
    const color = dc[colorIndex]; if (!color) return;
    const step = stepOverride ?? (it?.color_steps?.[color] || st.color_steps?.[color] || st.volume_step || 1);
    const current = Number(cs.quantities[color]) || 0;
    handleColorChange(color, String(Math.max(0, current + (direction === "up" ? step : -step))));
  };

  // Volume key handler ref (always latest)
  volumeKeyHandlerRef.current = (direction) => {
    const { settings: st, nextItem: ni, prevItem: pi } = latestRef.current;
    const action = st.volume_button_action || "navigate";
    if (action === "navigate") {
      const buildUrl = (itemId) => `/item/${itemId}`;
      if (direction === "up") { if (ni) navigate(buildUrl(ni.id), { replace: true }); else toast({ title: "This is the last item", duration: 1200 }); }
      else { if (pi) navigate(buildUrl(pi.id), { replace: true }); else toast({ title: "This is the first item", duration: 1200 }); }
      return;
    }
    changeQuantity(direction);
  };

  // Volume keys listener
  useEffect(() => {
    const handleKey = (e) => {
      const isUp = e.key === "AudioVolumeUp" || e.key === "VolumeUp" || e.keyCode === 175;
      const isDown = e.key === "AudioVolumeDown" || e.key === "VolumeDown" || e.keyCode === 174;
      if (!isUp && !isDown) return;
      e.preventDefault();
      volumeKeyHandlerRef.current?.(isUp ? "up" : "down");
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!item) return;
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("voice") === "1") {
      setIsListening(true);
    }
  }, [item, id]);

  useEffect(() => {
    mountedRef.current = true;
    const onHide = () => { if (document.visibilityState === "hidden") flushSave(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flushSave);
    window.addEventListener("beforeunload", flushSave);
    return () => {
      mountedRef.current = false;
      clearAdvanceTimer();
      if (manualVoiceTimerRef.current) clearTimeout(manualVoiceTimerRef.current);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flushSave);
      window.removeEventListener("beforeunload", flushSave);
      flushSave();
    };
  }, []);

  useEffect(() => {
    if (stockViewMode !== "valuable") setVoiceCountActive(false);
  }, [stockViewMode]);

  const swipeHandlers = useSwipe({
    onSwipeLeft: () => handleNext(),
    onSwipeRight: () => handlePrev(),
    threshold: settings.swipe_threshold || 120,
  });

  if (loading) return (<div className="flex items-center justify-center h-64"><div className="w-7 h-7 border-3 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>);
  if (!item) return <p className="text-center text-slate-400 py-20">{t("item.notFound")}</p>;

  const currentColor = (viewMode === "slideshow" || viewMode === "carousel3d") ? searchedColors[slideIndex] : (focusedIndex != null ? searchedColors[focusedIndex] : null);
  const currentLimit = currentColor ? colorState.limits[currentColor] : null;

  return (
    <div className="max-w-2xl mx-auto overflow-x-hidden" {...swipeHandlers}>
      <div className="sticky top-0 z-20 bg-background pb-1">
      <div className="flex justify-end mb-1 px-1"><BranchSwitcher compact /></div>
      {!canEditStructure && (
        <div className="mb-1 px-1">
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 text-[11px] text-amber-700 text-center font-medium">
            Quantity only — naam / colour / background changes Branch No 1 se karein
          </div>
        </div>
      )}
      {mergedView && (
        <div className="mb-1 px-1">
          <div className="bg-primary/10 border border-primary/30 rounded-lg px-3 py-1.5 text-[11px] text-primary text-center font-bold">
            All Branches — har colour ka qty sab shops ka total hai
          </div>
        </div>
      )}
      <ItemInfoBar item={item} totalQty={totalQty} totalAmount={totalAmount} prevItem={prevItem} nextItem={nextItem} onPrev={handlePrevItem} onNext={handleNextItem} currentItemIndex={currentItemIndex} siblingItems={siblingItems} onJumpToItem={handleJumpToItem} saveStatus={saveStatus} imageUrl={imageUrl} onImageChange={handleImageChange} onImageMarker={() => setShowMarkerDialog(true)} markerCount={markerCount} currentColor={currentColor} currentLimit={currentLimit} onLimitChange={handleLimitChange} controlsCollapsed={controlsCollapsed} onToggleControls={() => setControlsCollapsed((p) => !p)} onBack={handleBack} />
      {!controlsCollapsed && (
        <>
        <ItemDetailPanel item={item} onBack={handleBack} canUndo={canUndo} canRedo={canRedo} onUndo={undo} onRedo={redo} viewMode={viewMode} onViewModeChange={handleViewModeChange} isListening={isListening} onToggleListening={() => setIsListening((p) => !p)} searchQuery={searchQuery} onSearchChange={setSearchQuery} onEdit={() => setShowEdit(true)} onCopyColors={handleCopyColors} onPasteColors={handlePasteColors} onScan={() => setShowScan(true)} onPrint={() => setShowPrint(true)} onClearQuantities={() => setShowClearConfirm(true)} onSetDefaultViewMode={() => setDefaultViewMode(viewMode)} isDefault={viewMode === getDefaultViewMode()} canEditStructure={canEditStructure} />
        {focusedIndex != null && searchedColors[focusedIndex] && (
          <div className="mt-1 bg-slate-900 text-white rounded-lg px-3 py-1.5 mx-1 text-sm font-bold flex items-center justify-between">
            {showBranchBadge && <BranchBadge branchId={item.branch_id} branches={sortedBranches} />}
            <span className="truncate">{item.name}</span>
            <span className="shrink-0 ml-2 px-2 py-0.5 rounded text-xs" style={{ backgroundColor: colorState.colorBgColors[searchedColors[focusedIndex]] || getColorBg(searchedColors[focusedIndex]) || "#475569", color: getContrastTextColor(colorState.colorBgColors[searchedColors[focusedIndex]] || getColorBg(searchedColors[focusedIndex]) || "#475569") }}>
              {searchedColors[focusedIndex]}
            </span>
          </div>
        )}
        </>
      )}
      </div>

      <>
          {multiSelectMode ? (
            <div className="bg-white rounded-xl border border-slate-200 p-4 mb-4">
              <p className="text-sm font-medium text-slate-700 mb-3">Select colors · رنگ منتخب کریں</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {searchedColors.map((color) => {
                  const selected = selectedColors.has(color);
                  const bg = colorState.colorBgColors[color] || getColorBg(color) || "#f8fafc";
                  const txt = getContrastTextColor(bg);
                  return (
                    <button key={color} onClick={() => toggleSelectColor(color)}
                      className={`rounded-xl p-3 border-2 transition-all flex items-center gap-2 ${selected ? "border-emerald-500 ring-2 ring-emerald-400/30" : "border-slate-200"}`}
                      style={{ backgroundColor: bg }}>
                      <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${selected ? "bg-emerald-500 border-emerald-500" : "border-slate-300 bg-white/80"}`}>
                        {selected && <Check size={12} className="text-white" />}
                      </div>
                      <span className="text-sm font-bold truncate" style={{ color: txt }}>{color}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
          <>
          {!controlsCollapsed && (
            <>
            {entryMethod === "buttons" && (
            <div className="grid grid-cols-2 gap-3 mb-2">
              <button onClick={() => changeQuantity("down")} className="flex items-center justify-center bg-white border-2 border-slate-200 text-slate-700 rounded-2xl py-5 active:scale-95 transition-all select-none">
                <span className="text-4xl font-bold leading-none">−</span>
              </button>
              <button onClick={() => changeQuantity("up")} className="flex items-center justify-center bg-slate-900 text-white rounded-2xl py-5 active:scale-95 transition-all select-none">
                <span className="text-4xl font-bold leading-none">+</span>
              </button>
            </div>
            )}
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex gap-1.5">
                <button onClick={() => setEntryMode("read-only")} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${entryMethod === "read-only" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-500"}`}>Read-only</button>
                <button onClick={() => setEntryMode("keyboard")} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${entryMethod === "keyboard" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-500"}`}>Keyboard</button>
                <button onClick={() => setEntryMode("buttons")} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${entryMethod === "buttons" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-500"}`}>Buttons</button>
              </div>
              {entryMethod === "buttons" && (
                <label className="flex items-center gap-1.5 text-xs text-slate-500">
                  Step
                  <input type="number" min="1" value={buttonStep} onChange={(e) => updateButtonStep(e.target.value)} className="w-16 text-center border border-slate-200 rounded-lg px-2 py-1 text-xs tabular-nums focus:outline-none focus:border-slate-900" />
                </label>
              )}
            </div>
            {canEditStructure && (
            <div className="flex gap-2 mb-2">
              <input type="text" value={newColorName} onChange={(e) => setNewColorName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleAddColor()} placeholder={t("item.newColorPlaceholder")} className="flex-1 border-2 border-slate-200 rounded-lg px-3 py-2 text-sm placeholder:text-slate-300 focus:outline-none focus:border-slate-900" />
              <button onClick={handleAddColor} className="flex items-center gap-1 bg-slate-100 text-slate-700 rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-200 transition-colors"><Plus size={16} /> {t("item.addColor")}</button>
            </div>
            )}
            <button onClick={() => setShowBarcode(true)} className="w-full flex items-center justify-center gap-2 bg-white border-2 border-slate-200 text-slate-900 rounded-xl py-2.5 text-sm font-medium mb-4 active:scale-[0.98] transition-all">
              <ScanLine size={16} /> Generate Barcode
            </button>
            {canEditStructure && (
            <label className="flex items-center gap-1.5 text-xs text-slate-500 mb-4 cursor-pointer">
              <input type="checkbox" checked={copyToOthers} onChange={(e) => setCopyToOthers(e.target.checked)} className="w-3.5 h-3.5" />
              {t("item.copyToOthers")}
            </label>
            )}
            </>
          )}
          {isListening && (
            <VoiceEntryBar
              ref={voiceBarRef}
              colors={searchedColors}
              quantities={colorState.quantities}
              isListening={isListening}
              onToggleListening={() => setIsListening((p) => !p)}
              onVoiceEntry={handleVoiceEntry}
              onCurrentColorChange={handleVoiceCurrentColor}
              autoAdvanceDelay={settings.auto_advance_delay || 800}
              waitingDelay={settings.voice_waiting_delay || 5000}
              startColorIndex={(viewMode === "slideshow" || viewMode === "carousel3d") ? slideIndex : (focusedIndex != null ? focusedIndex : 0)}
              onAdvanceItem={() => { if (nextItem) navigate(buildItemUrl(nextItem.id), { replace: true }); }}
              hideToggleButton
            />
          )}
          {stockViewMode === "valuable" && (
            <ValuableVoiceCount
              colors={searchedColors}
              quantities={colorState.quantities}
              nextItemName={nextItem?.name}
              onNextItem={() => { if (nextItem) navigate(buildItemUrl(nextItem.id), { replace: true }); }}
              onClearColor={handleClearColor}
              isActive={voiceCountActive}
              onToggle={() => setVoiceCountActive((p) => !p)}
              startIdx={focusedIndex != null ? focusedIndex : 0}
            />
          )}

          {viewMode === "card" && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 mb-4">
              <p className="text-sm font-medium text-slate-700 mb-3">{t("item.colors")}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {viewColors.map((color, index) => (
                  isPeshawar ? (
                    <PeshawarColorCell key={color} color={color} quantity={viewQuantities[color]} onToggle={() => handlePeshawarToggle(color)} bgColor={colorState.colorBgColors[color] || ""} textColor={colorState.colorTextColors[color] || ""} />
                  ) : (
                    <ColorQuantityCell key={color} ref={(el) => { inputRefs.current[index] = el; }} color={color} quantity={viewQuantities[color]} limit={colorState.limits[color]} bgColor={colorState.colorBgColors[color] || ""} textColor={colorState.colorTextColors[color] || ""}                     isFocused={focusedIndex === index} isVoiceActive={false} highlighted={highlightedColor === color} locked={mergedView || entryMethod !== "keyboard"} structureLocked={!canEditStructure}
                    onQuantityChange={(val) => handleColorChange(color, val)} onQuantityEnter={() => advance(index)} onLimitChange={(val) => handleLimitChange(color, val)} onBgColorChange={(val) => handleBgColorChange(color, val)} onTextColorChange={(val) => handleTextColorChange(color, val)} onClear={() => handleClearColor(color)} onRemove={() => handleRemoveColor(color)} onFocus={() => handleFocusIndex(index)} isCustom={colorState.extraColors.includes(color)} step={item.color_steps?.[color]} onStepChange={(val) => handleStepChange(color, val)} onRenameColor={handleRenameColor} onLongPressColor={handleLongPressColor} limitEditing={limitEdit.editingFor(color)} onLimitOpenEdit={limitEdit.openEdit} onLimitEnterEdit={limitEdit.enterEdit} onLimitCloseEdit={limitEdit.closeEdit} />
                  )
                ))}
                {viewColors.length === 0 && <p className="col-span-full text-center text-slate-400 text-sm py-6">No colors found</p>}
              </div>
            </div>
          )}
          {viewMode === "table" && (
            <div className="mb-4">
              <ColorTableView colors={viewColors} focusedIndex={focusedIndex != null ? focusedIndex : 0} colorSteps={item?.color_steps} defaultStep={settings.volume_step} quantities={viewQuantities} limits={colorState.limits} colorBgColors={colorState.colorBgColors} colorTextColors={colorState.colorTextColors} highlightedColor={highlightedColor} locked={mergedView || entryMethod !== "keyboard"} onQuantityChange={handleColorChange} onLimitChange={handleLimitChange} registerRef={(index, el) => { inputRefs.current[index] = el; }} onFocusIndex={handleFocusIndex} onResetAdvance={resetAdvanceTimer} onEnter={(index) => advance(index)} onClear={handleClearColor} onLongPressColor={handleLongPressColor} structureLocked={!canEditStructure} limitEdit={limitEdit} />
            </div>
          )}
          {viewMode === "slideshow" && <ColorSlideshow itemName={item.name} colors={viewColors} quantities={viewQuantities} limits={colorState.limits} colorBgColors={colorState.colorBgColors} colorTextColors={colorState.colorTextColors} highlightedColor={highlightedColor} locked={mergedView || entryMethod !== "keyboard"} slideIndex={slideIndex} onSlideIndexChange={setSlideIndex} onQuantityChange={handleColorChange} onLimitChange={handleLimitChange} onResetAdvance={resetAdvanceTimer} onAdvance={() => advance()} isPeshawar={isPeshawar} onNextItem={() => { if (nextItem) navigate(buildItemUrl(nextItem.id), { replace: true }); }} onPrevItem={() => { if (prevItem) navigate(buildItemUrl(prevItem.id), { replace: true }); }} onClear={handleClearColor} onLongPressColor={handleLongPressColor} structureLocked={!canEditStructure} limitEdit={limitEdit} itemPrice={item.price} totalQty={totalQty} totalAmount={totalAmount} />}
          {viewMode === "carousel3d" && <Color3DCarousel colors={viewColors} quantities={viewQuantities} limits={colorState.limits} colorBgColors={colorState.colorBgColors} colorTextColors={colorState.colorTextColors} highlightedColor={highlightedColor} locked={mergedView || entryMethod !== "keyboard"} slideIndex={slideIndex} onSlideIndexChange={setSlideIndex} onQuantityChange={handleColorChange} onLimitChange={handleLimitChange} onResetAdvance={resetAdvanceTimer} onAdvance={() => advance()} onClear={handleClearColor} onLongPressColor={handleLongPressColor} structureLocked={!canEditStructure} limitEdit={limitEdit} itemName={item.name} itemPrice={item.price} totalAmount={totalAmount} totalQty={totalQty} onNextItem={() => { if (nextItem) navigate(buildItemUrl(nextItem.id), { replace: true }); }} onPrevItem={() => { if (prevItem) navigate(buildItemUrl(prevItem.id), { replace: true }); }} />}
          </>
          )}
        </>

      <PrintShareDialog open={showPrint} onOpenChange={setShowPrint} item={item} quantities={colorState.quantities} limits={colorState.limits} totalQty={totalQty} totalAmount={totalAmount} allColors={displayColors} />
      <ColorScanDialog open={showScan} onOpenChange={setShowScan} colors={[...baseColors, ...colorState.extraColors]} limits={colorState.limits} colorBgColors={colorState.colorBgColors} onApply={handleScanApply} item={item} onProfileSaved={(profile) => setItem((p) => ({ ...p, scan_profile: profile }))} onItemImageChange={handleImageChange} />
      <ImageMarkerDialog open={showMarkerDialog} onOpenChange={setShowMarkerDialog} imageUrl={imageUrl} colors={[...baseColors, ...colorState.extraColors]} colorBgColors={colorState.colorBgColors} colorMarkers={colorMarkers} onSave={handleMarkersChange} />
      <EditItemDialog open={showEdit} onOpenChange={setShowEdit} item={item} onSaved={handleEditSaved} />
      <ConfirmDialog open={showClearConfirm} onOpenChange={setShowClearConfirm} title={t("item.clearQuantities")} message={t("item.clearConfirm")} confirmLabel={t("common.confirm")} onConfirm={handleClearQuantities} />
      <CopyColorsDialog open={showCopyColors} onOpenChange={setShowCopyColors} colors={[...baseColors, ...colorState.extraColors]} onCopy={handleCopyColorsConfirm} />
      <PasteColorsDialog open={showPasteColors} onOpenChange={setShowPasteColors} clip={getClipboard()} siblingCount={siblingItems.length} onPaste={handlePasteColorsConfirm} />
      <BarcodeLabel open={showBarcode} onOpenChange={setShowBarcode} item={item} color={highlightedColor || ""} />
      <MultiSelectBar count={selectedColors.size} onDelete={handleBulkDeleteColors} onClear={handleBulkClearColors} onCancel={cancelMultiSelect} />
    </div>
  );
}