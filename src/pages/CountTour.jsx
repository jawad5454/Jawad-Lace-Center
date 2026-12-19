import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { db } from "@/lib/offlineDb";
import { useBranch } from "@/lib/branchContext";
import { getColorsForCategory, getColorBg, getContrastTextColor } from "@/lib/colors";
import { loadSettings, DEFAULT_SETTINGS } from "@/lib/settings";
import { cacheItems, getCachedItems, updateCachedItem } from "@/lib/offlineCache";
import { trackEvent } from "@/lib/analytics";
import { ArrowRight, CheckCircle2, ListChecks, ScanLine, ChevronLeft, ChevronRight } from "lucide-react";
import BarcodeScanner from "@/components/barcode/BarcodeScanner";
import { lookupByBarcode } from "@/lib/barcodeHelpers";
import { useToast } from "@/components/ui/use-toast";
import BranchSwitcher from "@/components/stock/BranchSwitcher";
import VoiceConversation from "@/components/stock/VoiceConversation";
import {
  startListening, stopListening, speak, stopSpeaking,
  parseLocalIntent, parseLLMIntent, isSpeechRecognitionSupported,
} from "@/lib/voiceAssistant";

const STANDARD_CATS = ["LACE", "DAHGA", "PEARL"];
const categoryLabels = { LACE: "Lace", DAHGA: "Thread", PEARL: "Pearl" };
// Aise actions jin mein item badalta hai — assistant khud naye item ka naam
// bolta hai, isliye generic reply ka alag se speak nahi karna.
const NAV_ACTIONS = new Set(["next_item", "prev_item", "skip", "go_to_item"]);

const dedupColors = (colors) => {
  const seen = new Set(); const result = [];
  for (const c of colors) { if (!seen.has(c)) { seen.add(c); result.push(c); } }
  return result;
};

export default function CountTour() {
  const { getBranchQuery, matchesBranch, selectedBranches } = useBranch();
  const { toast } = useToast();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [rawItems, setRawItems] = useState([]);
  const [customCats, setCustomCats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [itemIndex, setItemIndex] = useState(() => { try { return Number(sessionStorage.getItem("countTour_itemIndex")) || 0; } catch { return 0; } });
  const [quantities, setQuantities] = useState({});
  const [complete, setComplete] = useState(() => { try { return sessionStorage.getItem("countTour_complete") === "true"; } catch { return false; } });
  const [started, setStarted] = useState(() => { try { return sessionStorage.getItem("countTour_started") === "true"; } catch { return false; } });
  const [showScan, setShowScan] = useState(false);

  // Voice conversation state
  const [messages, setMessages] = useState([]);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [autoMode, setAutoMode] = useState(true);
  const quantitiesRef = useRef({});
  const allItemsRef = useRef([]);
  const autoModeRef = useRef(true);
  autoModeRef.current = autoMode;
  quantitiesRef.current = quantities;

  const speechSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    trackEvent("page_view_count_tour");
    loadSettings().then(setSettings);
    const cached = getCachedItems().filter(matchesBranch);
    if (cached.length) { setRawItems(cached); setLoading(false); }
    db.StockItem.filter(getBranchQuery(), "-total_amount", 500).then((data) => {
      const filtered = data.filter(matchesBranch);
      setRawItems(filtered); cacheItems(filtered); setLoading(false);
    }).catch(() => { if (!cached.length) setLoading(false); });
    db.Category.list("sort_order", 100).then(setCustomCats).catch(() => {});
  }, [selectedBranches]);

  const allItems = useMemo(() => {
    const catOrder = [...STANDARD_CATS, ...customCats.map((c) => c.name)];
    const sorted = [];
    for (const cat of catOrder) {
      const catItems = rawItems.filter((i) => i.category === cat).sort((a, b) => (b.total_amount || 0) - (a.total_amount || 0));
      sorted.push(...catItems);
    }
    const known = new Set(catOrder);
    sorted.push(...rawItems.filter((i) => !known.has(i.category)));
    return sorted;
  }, [rawItems, customCats]);
  allItemsRef.current = allItems;

  const currentItem = allItems[itemIndex];
  const colors = useMemo(() => {
    if (!currentItem) return [];
    return dedupColors([...getColorsForCategory(currentItem.category), ...(currentItem.custom_colors || [])]);
  }, [currentItem]);
  const [colorIndex, setColorIndex] = useState(0);
  const currentColor = colors[colorIndex];

  useEffect(() => {
    setQuantities((prev) => {
      const next = { ...prev };
      for (const it of allItems) { if (!next[it.id]) next[it.id] = { ...(it.color_quantities || {}) }; }
      return next;
    });
  }, [allItems]);

  useEffect(() => { setColorIndex(0); }, [itemIndex]);
  useEffect(() => { try { sessionStorage.setItem("countTour_itemIndex", String(itemIndex)); } catch {} }, [itemIndex]);
  useEffect(() => { try { sessionStorage.setItem("countTour_started", String(started)); } catch {} }, [started]);
  useEffect(() => { try { sessionStorage.setItem("countTour_complete", String(complete)); } catch {} }, [complete]);

  const qty = quantities[currentItem?.id]?.[currentColor] ?? 0;

  const saveItem = async (itemId) => {
    const q = quantitiesRef.current[itemId];
    if (!q) return;
    const cleanQty = {};
    for (const [k, v] of Object.entries(q)) {
      if (v !== "" && v !== undefined && v !== null) { const n = Number(v); if (!isNaN(n) && n >= 0) cleanQty[k] = n; }
    }
    const total_quantity = Object.values(cleanQty).reduce((s, v) => s + v, 0);
    const item = allItemsRef.current.find((i) => i.id === itemId);
    const total_amount = total_quantity * (item?.price || 0);
    updateCachedItem(itemId, { color_quantities: cleanQty, total_quantity, total_amount });
    try { await db.StockItem.update(itemId, { color_quantities: cleanQty, total_quantity, total_amount }); } catch {}
  };

  // Naye item ka naam + pehla rang bolo, phir auto-mode mein listening resume karo.
  const announceMove = (item, prefix) => {
    if (!autoModeRef.current || !item) return;
    const itemColors = dedupColors([...getColorsForCategory(item.category), ...(item.custom_colors || [])]);
    const msg = `${prefix} ${item.name}۔ پہلا رنگ ${itemColors[0] || ""}۔`;
    addMessage("app", msg);
    setIsSpeaking(true);
    speak(msg, () => {
      setIsSpeaking(false);
      if (autoModeRef.current) setTimeout(() => startVoice(), 300);
    });
  };

  const goNextItem = async () => {
    const wasAuto = autoModeRef.current;
    if (currentItem) await saveItem(currentItem.id);
    if (itemIndex < allItems.length - 1) {
      const nextItem = allItems[itemIndex + 1];
      setItemIndex(itemIndex + 1);
      if (wasAuto) announceMove(nextItem, "سب ہو گیا۔ اگلا آئٹم");
    } else {
      stopAll();
      setComplete(true);
      if (wasAuto) {
        const msg = "سب مکمل ہو گیا! خدا حافظ۔";
        addMessage("app", msg);
        setIsSpeaking(true);
        speak(msg, () => setIsSpeaking(false));
      }
    }
  };
  const goPrevItem = () => {
    if (itemIndex > 0) {
      const prevItem = allItems[itemIndex - 1];
      setItemIndex(itemIndex - 1);
      if (autoModeRef.current) announceMove(prevItem, "پچھلا آئٹم");
    }
  };

  const addMessage = (role, text) => setMessages((prev) => [...prev, { role, text }]);

  // Process a voice transcript
  const processTranscript = useCallback(async (transcript) => {
    if (!transcript.trim()) return;
    addMessage("user", transcript);
    setIsThinking(true);

    const context = {
      currentItem, currentColor, colors,
      quantities: quantitiesRef.current[currentItem?.id] || {},
      itemIndex, totalItems: allItems.length,
      allItems,
    };

    // Try local parser first (works without credits)
    let result = parseLocalIntent(transcript, context);

    // If local parser fails, try LLM (needs credits)
    if (!result) {
      const llmResult = await parseLLMIntent(transcript, context);
      if (llmResult) {
        result = {
          action: llmResult.action,
          color: llmResult.color,
          qty: llmResult.qty,
          reply: llmResult.reply,
        };
      } else {
        result = { action: "none", reply: "معاف کیجیے، میں سمجھ نہیں پایا۔ آپ کہہ سکتے ہیں: next، price، total، یا رنگ کا نام اور مقدار۔" };
      }
    }

    setIsThinking(false);

    // Navigation actions khud naye item ka naam bolte hain — generic reply ka
    // alag speak na karein warna do bar bolta hai.
    if (NAV_ACTIONS.has(result.action)) {
      addMessage("app", result.reply);
      executeAction(result);
      return;
    }

    addMessage("app", result.reply);
    setIsSpeaking(true);
    speak(result.reply, () => {
      setIsSpeaking(false);
      executeAction(result);
    });
  }, [currentItem, currentColor, colors, itemIndex, allItems.length]);

  const executeAction = useCallback((result) => {
    if (!result) return;
    // handledResume = is action ne khud announce + resume kar diya (nav actions)
    let handledResume = false;
    switch (result.action) {
      case "next_item": goNextItem(); handledResume = true; break;
      case "prev_item": goPrevItem(); handledResume = true; break;
      case "next_color":
        if (colorIndex < colors.length - 1) setColorIndex(colorIndex + 1);
        else { goNextItem(); handledResume = true; }
        break;
      case "skip": goNextItem(); handledResume = true; break;
      case "go_to_item":
        if (result.itemId) {
          const idx = allItemsRef.current.findIndex((i) => i.id === result.itemId);
          if (idx >= 0) {
            const target = allItemsRef.current[idx];
            setItemIndex(idx);
            if (autoModeRef.current) announceMove(target, "آئٹم");
            handledResume = true;
          }
        }
        break;
      case "set_quantity":
        if (currentItem && result.color) {
          setQuantities((prev) => ({ ...prev, [currentItem.id]: { ...(prev[currentItem.id] || {}), [result.color]: result.qty } }));
        }
        break;
      case "stop": stopAll(); break;
      default: break;
    }
    // Auto-resume listening if in auto mode (nav actions khud resume karte hain)
    if (autoModeRef.current && result.action !== "stop" && !handledResume) {
      setTimeout(() => startVoice(), 500);
    }
  }, [currentItem, colorIndex, colors.length]);

  const startVoice = useCallback(() => {
    if (!speechSupported) { toast({ title: "Voice not supported on this device", variant: "destructive" }); return; }
    stopSpeaking();
    setIsSpeaking(false);
    setIsListening(true);
    startListening((transcript, isFinal) => {
      if (isFinal) {
        setIsListening(false);
        processTranscript(transcript);
      }
    }, () => {
      setIsListening(false);
    });
  }, [speechSupported, processTranscript]);

  const stopAll = useCallback(() => {
    stopListening();
    stopSpeaking();
    setIsListening(false);
    setIsSpeaking(false);
    setAutoMode(false);
  }, []);

  const toggleListen = () => {
    if (isListening) { stopListening(); setIsListening(false); }
    else if (isSpeaking) { stopSpeaking(); setIsSpeaking(false); }
    else startVoice();
  };

  const handleScanCode = async (code) => {
    setShowScan(false);
    const res = await lookupByBarcode(code);
    if (!res) { toast({ title: "No item matches this barcode", variant: "destructive" }); return; }
    const idx = allItems.findIndex((i) => i.id === res.item.id);
    if (idx < 0) { toast({ title: "Item not in this tour", variant: "destructive" }); return; }
    setItemIndex(idx);
    toast({ title: res.item.name, duration: 1000 });
  };

  useEffect(() => {
    return () => { stopListening(); stopSpeaking(); };
  }, []);

  if (loading) return (<div className="flex items-center justify-center h-64"><div className="w-7 h-7 border-3 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>);

  if (allItems.length === 0) {
    return (
      <div className="max-w-md mx-auto text-center py-16 px-4">
        <p className="text-slate-500 mb-4">No items found. Please add items first.</p>
        <Link to="/" className="text-slate-900 font-medium">Back to Dashboard</Link>
      </div>
    );
  }

  if (complete) {
    return (
      <div className="max-w-md mx-auto text-center py-12 px-4">
        <CheckCircle2 size={64} className="text-emerald-500 mx-auto mb-4" />
        <h2 className="text-2xl font-bold mb-2 text-slate-900">Counting Complete! ✓</h2>
        <p className="text-slate-500 mb-6">All color counts for {allItems.length} items saved</p>
        <Link to="/shopping" className="inline-flex items-center gap-2 bg-slate-900 text-white rounded-xl px-6 py-3.5 font-bold text-base active:scale-[0.98] transition-all">
          <ListChecks size={20} /> View Shopping List
        </Link>
        <button onClick={() => { setComplete(false); setStarted(false); setItemIndex(0); try { sessionStorage.removeItem("countTour_itemIndex"); sessionStorage.removeItem("countTour_started"); sessionStorage.removeItem("countTour_complete"); } catch {} }} className="mt-3 text-sm text-slate-500 font-medium">Start New Count</button>
        <div className="mt-3"><Link to="/" className="text-slate-400 text-sm">Back to Dashboard</Link></div>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="max-w-md mx-auto py-6 px-4">
        <div className="flex items-center justify-between mb-4">
          <Link to="/" className="text-slate-400 hover:text-slate-600"><ArrowRight size={18} /></Link>
          <BranchSwitcher compact />
        </div>
        <h2 className="text-xl font-bold text-slate-900 text-center mb-2">Voice Count Assistant</h2>
        <p className="text-slate-500 text-center mb-6 text-sm">آپ بولیں، app سن کر جواب دے گی۔ آئٹم اور رنگ کی معلومات پوچھیں یا quantity سیٹ کریں۔</p>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-4 text-sm text-slate-600 space-y-2">
          <p>• <b>{allItems.length}</b> items ready for counting</p>
          <p>• بول کر quantity سیٹ کریں: "red کا 5"</p>
          <p>• اگلے آئٹم پر جائیں: "next"</p>
          <p>• معلومات پوچھیں: "yeh kya hai?"</p>
          <p>• app بول کر جواب دے گی</p>
        </div>
        {!speechSupported && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 text-xs text-amber-700">
            آپ کے براؤزر میں voice recognition نہیں ہے۔ آپ scan یا type کر سکتے ہیں۔
          </div>
        )}
        <button onClick={() => { setStarted(true); setComplete(false); setItemIndex(0); setAutoMode(true); setTimeout(() => startVoice(), 800); }} className="w-full btn-cta rounded-2xl py-4 font-bold text-lg flex items-center justify-center gap-2 active:scale-[0.98] transition-all">
          Start Voice Count <ArrowRight size={20} />
        </button>
        <button onClick={() => { setStarted(true); setComplete(false); setItemIndex(0); setAutoMode(false); }} className="w-full mt-2 py-3 text-sm text-slate-500 font-medium">بغیر voice کے جاری رکھیں</button>
      </div>
    );
  }

  const progress = Math.round((itemIndex / allItems.length) * 100);

  return (
    <div className="flex flex-col h-[100dvh] max-w-md mx-auto pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* Top bar */}
      <div className="flex items-center gap-2 px-4 pt-3 pb-2">
        <Link to="/" className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200 shrink-0" onClick={() => currentItem && saveItem(currentItem.id)}>
          <ArrowRight size={18} />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span className="font-medium">{itemIndex + 1} / {allItems.length}</span>
            <span>{categoryLabels[currentItem.category] || currentItem.category}</span>
          </div>
          <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
            <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <BranchSwitcher compact />
      </div>

      {/* Color nav */}
      <div className="flex items-center justify-center gap-3 px-4 py-1">
        <button onClick={() => colorIndex > 0 && setColorIndex(colorIndex - 1)} disabled={colorIndex === 0} className="p-1.5 rounded-lg bg-slate-100 text-slate-600 disabled:opacity-30">
          <ChevronLeft size={18} />
        </button>
        <span className="text-sm font-medium text-slate-600">{colorIndex + 1} / {colors.length}</span>
        <button onClick={() => colorIndex < colors.length - 1 ? setColorIndex(colorIndex + 1) : goNextItem()} className="p-1.5 rounded-lg bg-slate-100 text-slate-600">
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Voice conversation */}
      <VoiceConversation
        messages={messages}
        isListening={isListening}
        isSpeaking={isSpeaking}
        isThinking={isThinking}
        onToggleListen={toggleListen}
        currentItem={currentItem}
        currentColor={currentColor}
        itemIndex={itemIndex}
        totalItems={allItems.length}
        qty={qty}
      />

      {/* Bottom controls */}
      <div className="px-4 pb-3 flex gap-2">
        <button onClick={() => setShowScan(true)} className="flex items-center justify-center gap-1.5 bg-white border border-slate-200 text-slate-700 rounded-xl px-3 py-2.5 text-sm font-medium active:scale-[0.98] transition-all">
          <ScanLine size={16} /> Scan
        </button>
        <button onClick={goPrevItem} disabled={itemIndex === 0} className="flex-1 bg-white border border-slate-200 text-slate-600 rounded-xl py-2.5 text-sm font-medium disabled:opacity-30 active:scale-[0.98]">
          Previous
        </button>
        <button onClick={goNextItem} className="flex-1 bg-primary text-primary-foreground rounded-xl py-2.5 text-sm font-medium active:scale-[0.98]">
          Next Item
        </button>
      </div>

      <BarcodeScanner open={showScan} onClose={() => setShowScan(false)} onScan={handleScanCode} />
    </div>
  );
}