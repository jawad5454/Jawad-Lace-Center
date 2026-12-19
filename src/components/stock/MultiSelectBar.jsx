import { X, Trash2, Eraser } from "lucide-react";

export default function MultiSelectBar({ count, onDelete, onClear, onCancel }) {
  if (count === 0) return null;
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-slate-900 text-white px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] flex items-center justify-between gap-3 shadow-2xl">
      <button onClick={onCancel} className="flex items-center gap-2 text-sm font-bold active:scale-95">
        <X size={18} />
        <span>{count} selected</span>
      </button>
      <div className="flex items-center gap-2">
        {onClear && <button onClick={onClear} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/15 text-white text-sm font-medium active:scale-95 transition-transform"><Eraser size={15} /> Clear Qty</button>}
        {onDelete && <button onClick={onDelete} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-500 text-white text-sm font-bold active:scale-95 transition-transform"><Trash2 size={15} /> Delete</button>}
      </div>
    </div>
  );
}