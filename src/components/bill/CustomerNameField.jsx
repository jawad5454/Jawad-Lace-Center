import { User, Phone, X } from "lucide-react";

export default function CustomerNameField({ value = "", onChange, phone = "", onPhoneChange, suggestions = [] }) {
  const q = (value || "").trim().toLowerCase();
  const list = suggestions.filter((n) => !q || (n || "").toLowerCase().includes(q)).slice(0, 8);
  const hasData = !!(value || phone);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-3 mb-3">
      <div className="flex items-center gap-2 mb-2">
        <User size={14} className="text-slate-400" />
        <span className="text-xs font-semibold text-slate-500">Customer · گاہک کا نام / نمبر</span>
        {hasData && (
          <button
            onClick={() => { onChange(""); onPhoneChange?.(""); }}
            className="ml-auto flex items-center gap-1 text-[11px] text-slate-400"
          >
            <X size={12} /> ہٹائیں
          </button>
        )}
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="گاہک کا نام لکھیں یا آواز سے بولیں"
        className="w-full border border-slate-200 rounded-xl py-2.5 px-3 text-sm focus:outline-none focus:border-slate-900"
      />
      <div className="flex items-center gap-2 mt-2">
        <Phone size={13} className="text-slate-400 shrink-0" />
        <input
          type="tel"
          inputMode="tel"
          dir="ltr"
          value={phone}
          onChange={(e) => onPhoneChange?.(e.target.value.replace(/[^0-9+ ]/g, ""))}
          placeholder="03001234567 · گاہک کا نمبر"
          className="w-full border border-slate-200 rounded-xl py-2.5 px-3 text-sm tabular-nums focus:outline-none focus:border-slate-900"
        />
      </div>
      {list.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {list.map((n) => (
            <button
              key={n}
              onClick={() => onChange(n)}
              className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${n === value ? "bg-slate-900 text-white border-slate-900" : "bg-slate-50 border-slate-200 text-slate-600"}`}
            >
              {n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}