import { useEffect, useRef } from "react";

// Numeric keypad ke liye: har item ko ek number milta hai.
// User "×" se name field mein aata hai, number dabata hai, item chun jata hai.
// Naam search mein Space=neeche, .=upar se active result move hota hai.
export default function NumberedItemPicker({ items = [], activeIndex = -1, onPick }) {
  const listRef = useRef(null);
  useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    const el = listRef.current.children[activeIndex];
    if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
  }, [activeIndex, items]);
  if (!items.length) return null;
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2 mb-3">
      <div className="flex items-center justify-between mb-1.5 px-1">
        <span className="text-[11px] font-bold text-slate-600">آئٹم نمبر دبائیں · press number</span>
        <span className="text-[11px] text-slate-400">{items.length} items · Space=↓ · .=↑</span>
      </div>
      <div ref={listRef} className="flex flex-col gap-1 max-h-52 overflow-y-auto no-scrollbar">
        {items.map((it, i) => {
          const n = i + 1;
          const isActive = i === activeIndex;
          return (
            <button
              key={it.id}
              onClick={() => onPick(it)}
              className={`flex items-center gap-2 rounded-lg px-2 py-2 text-left transition-colors ${isActive ? "bg-slate-900 text-white" : "bg-white border border-slate-200"}`}
            >
              <span className={`shrink-0 w-7 h-7 rounded-md flex items-center justify-center text-xs font-bold ${isActive ? "bg-white text-slate-900" : "bg-slate-100 text-slate-600"}`}>{n}</span>
              <span className="flex-1 text-sm font-bold truncate" dir="rtl">{it.name}</span>
              <span className={`text-[11px] shrink-0 tabular-nums ${isActive ? "text-slate-200" : "text-slate-400"}`} dir="ltr">Rs {Number(it.price || 0).toLocaleString()}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}