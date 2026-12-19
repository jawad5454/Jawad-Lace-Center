import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import VoiceBillBar from "@/components/bill/VoiceBillBar";
import NumberedItemPicker from "@/components/bill/NumberedItemPicker";
import { matchByT9, matchItemsByName, dedupeByName, normName } from "@/lib/billVoice";

const fmt = (n) => Number(n || 0).toLocaleString();
const WHOLESALE_THRESHOLD = 2000;

const KEYS = [
  { k: "7", type: "num" }, { k: "8", type: "num" }, { k: "9", type: "num" }, { k: "C", type: "fn" },
  { k: "4", type: "num" }, { k: "5", type: "num" }, { k: "6", type: "num" }, { k: "⌫", type: "fn" },
  { k: "1", type: "num" }, { k: "2", type: "num" }, { k: "3", type: "num" }, { k: "×", type: "mul" },
  { k: "00", type: "num" }, { k: "0", type: "num" }, { k: ".", type: "num" }, { k: "✓", type: "eq" },
];

const keyClass = {
  num: "bg-white border border-slate-200 text-slate-900 text-xl font-bold",
  fn: "bg-slate-100 text-slate-600 text-lg font-bold",
  mul: "bg-slate-900 text-white text-2xl font-bold",
  eq: "bg-emerald-500 text-white text-2xl font-bold",
};

const T9_HINTS = ["2·ABC", "3·DEF", "4·GHI", "5·JKL", "6·MNO", "7·PQRS", "8·TUV", "9·WXYZ"];

// Single name field filters inline: digits → T9 match, letters → name match.
// Picking an item defaults its price to retail (wholesale once the running
// total reaches Rs 2,000), matching the online / new-order pricing.
export default function CalculatorPanel({ stockItems = [], onAddLine, billTotal = 0, billCount = 0, customerName = "", customerPhone = "", onSetCustomer, onSetPhone, active = true }) {
  const [focus, setFocus] = useState("qty");
  const [qtyStr, setQtyStr] = useState("");
  const [nameStr, setNameStr] = useState("");
  const [priceStr, setPriceStr] = useState("");
  const [pickedId, setPickedId] = useState(null);
  const [priceIsDefault, setPriceIsDefault] = useState(false);
  const [navIndex, setNavIndex] = useState(-1);

  const qtyRef = useRef(null);
  const nameRef = useRef(null);
  const priceRef = useRef(null);
  const didMountRef = useRef(false);

  const qty = Number(qtyStr) || 0;
  const price = priceStr === "" ? 0 : Number(priceStr) || 0;
  const typedName = nameStr.trim();

  const searchItems = useMemo(() => dedupeByName(stockItems), [stockItems]);

  const displayList = useMemo(() => {
    const t = typedName;
    if (!t) return searchItems.slice(0, 120);
    if (/^\d+$/.test(t)) return matchByT9(t, searchItems, 120);
    return matchItemsByName(t, searchItems, 120).map((r) => r.item);
  }, [typedName, searchItems]);

  useEffect(() => { setNavIndex(displayList.length ? 0 : -1); }, [typedName, displayList]);

  const picked = pickedId ? searchItems.find((it) => it.id === pickedId) || null : null;
  const item = picked;
  const lineName = item ? item.name : typedName;
  const total = qty > 0 && price > 0 ? qty * price : null;
  const canAdd = !!onAddLine && qty > 0 && price > 0 && !!lineName;

  const computeDefaultPrice = (it) => {
    const retail = Number(it?.retail_price) || 0;
    const wholesale = Number(it?.wholesale_price) || 0;
    const projected = (billTotal || 0) + (qty > 0 ? qty * retail : 0);
    return projected >= WHOLESALE_THRESHOLD ? wholesale : retail;
  };

  const setDefaultPrice = (val) => { setPriceStr(val == null || val === "" ? "" : String(val)); setPriceIsDefault(true); };

  // Re-evaluate retail/wholesale default when qty or bill total changes.
  useEffect(() => {
    if (!picked || !priceIsDefault) return;
    setPriceStr(String(computeDefaultPrice(picked)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qty, billTotal, picked, priceIsDefault]);

  // Auto-focus the active field (after mount) so the cursor visibly advances.
  useEffect(() => {
    if (!didMountRef.current) { didMountRef.current = true; return; }
    const ref = focus === "qty" ? qtyRef.current : focus === "name" ? nameRef.current : priceRef.current;
    if (ref) ref.focus();
  }, [focus]);

  const reset = () => { setQtyStr(""); setNameStr(""); setPriceStr(""); setPriceIsDefault(false); setPickedId(null); setNavIndex(-1); setFocus("qty"); };

  const moveNav = (dir) => {
    if (focus !== "name" || !displayList.length) return;
    setNavIndex((i) => { const base = i < 0 ? (dir > 0 ? 0 : displayList.length - 1) : i; return Math.max(0, Math.min(displayList.length - 1, base + dir)); });
  };

  const pickItem = (it) => { setPickedId(it.id); setNameStr(it.name); setDefaultPrice(computeDefaultPrice(it)); setFocus("price"); };
  const acceptCustomName = () => { setPickedId(null); setFocus("price"); };

  const confirmName = () => {
    if (displayList.length > 0 && typedName) { pickItem(displayList[navIndex >= 0 ? navIndex : 0] || displayList[0]); return; }
    if (typedName) { acceptCustomName(); return; }
    setFocus("price");
  };

  const handleAddLine = () => { if (!canAdd) return; onAddLine({ item, name: lineName, qty, price }); reset(); };

  const advance = () => {
    if (focus === "qty") { setFocus("name"); return; }
    if (focus === "name") { confirmName(); return; }
    if (focus === "price" && canAdd) handleAddLine();
  };

  const pressDigit = (d) => {
    if (focus === "qty") setQtyStr((p) => (p + d).replace(/^0+(?=\d)/, "").slice(0, 6));
    else if (focus === "price") {
      if (priceIsDefault) { setPriceStr(String(d)); setPriceIsDefault(false); return; }
      setPriceStr((p) => (p + d).replace(/^0+(?=\d)/, "").slice(0, 8));
    } else {
      setNameStr((p) => (p + d).slice(0, 40));
    }
  };

  const pressDot = () => {
    if (focus === "price") {
      if (priceIsDefault) { setPriceStr("0."); setPriceIsDefault(false); return; }
      setPriceStr((p) => (p.includes(".") ? p : `${p || "0"}.`));
    } else if (focus === "name") {
      /* ignore — "." not used in name search */
    } else advance();
  };

  const pressClear = () => {
    if (focus === "qty") setQtyStr("");
    else if (focus === "price") { setPriceStr(""); setPriceIsDefault(false); }
    else { setNameStr(""); setPickedId(null); }
  };

  const pressBack = () => {
    if (focus === "qty") setQtyStr((p) => p.slice(0, -1));
    else if (focus === "price") { if (priceIsDefault) { setPriceStr(""); setPriceIsDefault(false); return; } setPriceStr((p) => p.slice(0, -1)); }
    else setNameStr((p) => p.slice(0, -1));
  };

  const handleKey = (k) => {
    if (k === "C") return pressClear();
    if (k === "⌫") return pressBack();
    if (k === "×") return advance();
    if (k === "✓") return focus === "price" ? handleAddLine() : advance();
    if (k === "↓") return moveNav(1);
    if (k === "↑") return moveNav(-1);
    return pressDigit(k);
  };

  const onQtyChange = (v) => setQtyStr(v.replace(/[^\d]/g, "").slice(0, 6));
  const onPriceChange = (v) => { setPriceStr(v.replace(/[^\d.]/g, "")); if (priceIsDefault) setPriceIsDefault(false); };
  const onNameChange = (v) => {
    setNameStr(v);
    if (picked && v.trim() !== picked.name) {
      setPickedId(null);
      if (priceIsDefault) { setPriceStr(""); setPriceIsDefault(false); }
    }
  };

  // Physical keyboard / numeric keypad. When a field input is focused, native
  // typing handles it; this listener only routes keys when focus is outside an
  // input (e.g. after tapping an on-screen button) so both modes stay in sync.
  const keyHandlerRef = useRef(() => {});
  keyHandlerRef.current = handleKey;
  const focusRef = useRef(focus);
  focusRef.current = focus;
  useEffect(() => {
    if (!active) return;
    const onKey = (e) => {
      const k = e.key;
      const inField = e.target && e.target.matches && e.target.matches("input,textarea,select");
      if (focusRef.current === "name") {
        if (inField) return; // the name input handles its own keys natively
        if (k === "ArrowDown") { e.preventDefault(); keyHandlerRef.current("↓"); return; }
        if (k === "ArrowUp") { e.preventDefault(); keyHandlerRef.current("↑"); return; }
        if (k === "Enter" || k === "NumpadEnter") { e.preventDefault(); keyHandlerRef.current("✓"); return; }
        if (k === "Backspace") { e.preventDefault(); keyHandlerRef.current("⌫"); return; }
        if (k === "Escape" || k === "c" || k === "C") { e.preventDefault(); keyHandlerRef.current("C"); return; }
        if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); setNameStr((p) => (p + k).slice(0, 40)); return; }
        return;
      }
      if (inField) return; // native input typing
      if (k >= "0" && k <= "9") { e.preventDefault(); keyHandlerRef.current(k); return; }
      if (/^Numpad\d$/.test(k)) { e.preventDefault(); keyHandlerRef.current(k.slice(-1)); return; }
      if (k === "Enter" || k === "NumpadEnter") { e.preventDefault(); keyHandlerRef.current("✓"); return; }
      if (k === "." || k === "NumpadDecimal") { e.preventDefault(); keyHandlerRef.current("."); return; }
      if (k === "Backspace") { e.preventDefault(); keyHandlerRef.current("⌫"); return; }
      if (k === "Escape" || k === "c" || k === "C") { e.preventDefault(); keyHandlerRef.current("C"); return; }
      if (k === "*" || k === "×" || k === "NumpadMultiply") { e.preventDefault(); keyHandlerRef.current("×"); return; }
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [active]);

  const handlePrefill = ({ item: it, name, qty: q, price: p }) => {
    if (it) { setPickedId(it.id); setNameStr(it.name); setDefaultPrice(p != null ? p : computeDefaultPrice(it)); }
    else if (name) { setPickedId(null); setNameStr(name); if (p != null) setDefaultPrice(p); }
    if (q) setQtyStr(String(q));
    setFocus(q ? "price" : "qty");
  };

  const boxClass = (on) => `rounded-xl px-3 py-2 text-left border transition-colors ${on ? "border-emerald-400 bg-slate-800" : "border-slate-700"}`;
  const nameSub = picked ? (priceIsDefault ? "default" : `Rs ${priceStr || "0"}`) : typedName ? `${displayList.length} match` : "نمبر / حروف";
  const showCustom = !!typedName && (!picked || normName(picked.name) !== normName(typedName));

  return (
    <div>
      <VoiceBillBar stockItems={searchItems} onAddLine={onAddLine} onPrefill={handlePrefill} billTotal={billTotal} billCount={billCount} customerName={customerName} customerPhone={customerPhone} onSetCustomer={onSetCustomer} onSetPhone={onSetPhone} />

      <div className="bg-slate-900 rounded-2xl px-3 py-3 mb-3">
        <div className="flex items-center gap-2 mb-2">
          <span className="flex-1 text-xs font-bold text-slate-300 truncate">{lineName || "ترتیب: تعداد → نام → قیمت"}</span>
          {(lineName || qtyStr || nameStr || priceStr) && (
            <button onClick={reset} className="text-slate-400 hover:text-white shrink-0"><X size={13} /></button>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <div className={boxClass(focus === "qty")}>
            <span className="block text-[10px] text-slate-400">1 · Qty · تعداد</span>
            <input ref={qtyRef} type="text" inputMode="numeric" value={qtyStr} placeholder="0"
              onFocus={(e) => { setFocus("qty"); e.target.select(); }}
              onChange={(e) => onQtyChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); advance(); } }}
              className="block w-full bg-transparent text-xl font-bold text-white tabular-nums outline-none" dir="ltr" />
          </div>
          <div className={boxClass(focus === "name")}>
            <span className="block text-[10px] text-slate-400">2 · Name · نام · {nameSub}</span>
            <input ref={nameRef} type="text" value={nameStr} placeholder="نمبر یا حروف لکھیں..."
              onFocus={(e) => { setFocus("name"); e.target.select(); }}
              onChange={(e) => onNameChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); confirmName(); }
                else if (e.key === "ArrowDown") { e.preventDefault(); moveNav(1); }
                else if (e.key === "ArrowUp") { e.preventDefault(); moveNav(-1); }
              }}
              autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
              className="block w-full bg-transparent text-base font-bold text-white outline-none" dir="rtl" />
          </div>
          <div className={boxClass(focus === "price")}>
            <span className="block text-[10px] text-slate-400">3 · Price · قیمت {priceIsDefault && priceStr ? " · default" : ""}</span>
            <input ref={priceRef} type="text" inputMode="numeric" value={priceStr} placeholder="0"
              onFocus={(e) => { setFocus("price"); e.target.select(); }}
              onChange={(e) => onPriceChange(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAddLine(); } }}
              className="block w-full bg-transparent text-xl font-bold text-white tabular-nums outline-none" dir="ltr" />
          </div>
        </div>
        {total !== null && (
          <div className="mt-2 pt-1.5 border-t border-slate-700 flex items-baseline justify-end gap-1.5" dir="ltr">
            <span className="text-[10px] font-bold text-emerald-400 tracking-wide">TOTAL</span>
            <span className="text-xl font-bold text-emerald-400 tabular-nums truncate">{fmt(total)}</span>
          </div>
        )}
      </div>

      {focus === "name" && (
        <div className="mb-3">
          <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10px] text-slate-500 px-1 mb-1.5">
            {T9_HINTS.map((h) => <span key={h}>{h}</span>)}
          </div>
          {displayList.length > 0 ? (
            <NumberedItemPicker items={displayList} activeIndex={navIndex} onPick={pickItem} />
          ) : (
            <p className="text-center text-xs text-slate-400 py-3">کوئی مماثل آئٹم نہیں — حروف / نمبر تبدیل کریں</p>
          )}
          {showCustom && (
            <button onClick={acceptCustomName} className="w-full mt-2 flex items-center justify-center gap-1.5 bg-slate-100 border-2 border-slate-300 text-slate-900 rounded-xl py-2.5 text-sm font-bold active:scale-[0.98] transition-all">
              <Plus size={15} /> "{typedName}" کو کسٹم آئٹم کے طور پر استعمال کریں
            </button>
          )}
        </div>
      )}

      <button onClick={handleAddLine} disabled={!canAdd} className="w-full mb-3 flex items-center justify-center gap-2 bg-emerald-500 text-white rounded-xl py-3 font-bold text-sm active:scale-[0.98] transition-all disabled:bg-slate-100 disabled:text-slate-400">
        <Plus size={16} /> Bill mein add · بل میں شامل{canAdd ? ` — Rs ${fmt(total)}` : ""}
      </button>

      <div className="grid grid-cols-4 gap-2">
        {KEYS.map((key) => (
          <button key={key.k} onClick={() => handleKey(key.k)} className={`h-14 rounded-xl active:scale-95 transition-transform ${keyClass[key.type]} ${key.type === "eq" && !canAdd ? "opacity-40" : ""}`}>
            {key.k}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-slate-400 mt-2 text-center">ترتیب: تعداد → نام → قیمت · × سے اگلا، ✓ سے بل میں شامل</p>
    </div>
  );
}