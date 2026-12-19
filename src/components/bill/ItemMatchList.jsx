export default function ItemMatchList({ title, hint, rows = [], onPick }) {
  if (!rows.length) return null;
  return (
    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 mb-3">
      <div className="flex items-center gap-2 mb-1.5">
        <span className="text-[11px] font-bold text-emerald-700">{title}</span>
        {hint && <span className="text-[11px] text-emerald-600">{hint}</span>}
      </div>
      <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto">
        {rows.map((r) => (
          <button
            key={r.id}
            onClick={() => onPick(r.id)}
            className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${r.active ? "bg-emerald-500 text-white" : "bg-white border border-emerald-200 text-slate-800"}`}
          >
            <span className="flex-1 text-sm font-bold truncate">{r.name}</span>
            {r.category && <span className={`text-[10px] shrink-0 ${r.active ? "text-emerald-50" : "text-slate-400"}`}>{r.category}</span>}
            {r.price != null && <span className={`text-[11px] shrink-0 tabular-nums ${r.active ? "text-emerald-50" : "text-emerald-700"}`}>Rs {r.price}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}