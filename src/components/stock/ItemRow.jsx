import { Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";

export default function ItemRow({ item }) {
  return (
    <Link
      to={`/item/${item.id}`}
      className="flex items-center justify-between px-4 py-3 bg-white rounded-xl border border-slate-100 hover:border-slate-300 transition-colors group"
    >
      <div className="flex-1 min-w-0">
        <p className="font-medium text-slate-900 text-sm truncate">{item.name}</p>
        <div className="flex gap-4 mt-1 text-xs text-slate-400">
          <span>قیمت: {item.price?.toLocaleString()}</span>
          <span>تعداد: {item.total_quantity || 0}</span>
        </div>
      </div>
      <div className="flex items-center gap-3 shrink-0 mr-3">
        <p className="text-sm font-bold font-heading text-slate-900 tabular-nums">
          Rs {(item.total_amount || 0).toLocaleString()}
        </p>
        <ChevronLeft size={16} className="text-slate-300 group-hover:text-slate-500 transition-colors" />
      </div>
    </Link>
  );
}