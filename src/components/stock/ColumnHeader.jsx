import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { ChevronDown, ArrowUp, ArrowDown } from "lucide-react";

export default function ColumnHeader({ label, column, sortConfig, onSort, filterContent }) {
  const isSorted = sortConfig?.column === column;
  const direction = isSorted ? sortConfig.direction : null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="flex items-center gap-1 hover:bg-slate-200/60 rounded px-2 py-1 transition-colors">
          <span className="font-medium text-xs text-slate-700">{label}</span>
          {direction === "asc" ? (
            <ArrowUp size={12} className="text-slate-700" />
          ) : direction === "desc" ? (
            <ArrowDown size={12} className="text-slate-700" />
          ) : (
            <ChevronDown size={12} className="text-slate-400" />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-52 p-3" sideOffset={4}>
        <p className="text-xs font-semibold text-slate-500 mb-2">ترتیب دیں</p>
        <button
          onClick={() => onSort(column, "asc")}
          className={`flex items-center gap-2 w-full text-xs px-2 py-1.5 rounded transition-colors ${
            direction === "asc" ? "bg-slate-100 font-medium" : "hover:bg-slate-50"
          }`}
        >
          <ArrowUp size={14} /> صعودی
        </button>
        <button
          onClick={() => onSort(column, "desc")}
          className={`flex items-center gap-2 w-full text-xs px-2 py-1.5 rounded transition-colors ${
            direction === "desc" ? "bg-slate-100 font-medium" : "hover:bg-slate-50"
          }`}
        >
          <ArrowDown size={14} /> نزولی
        </button>
        {filterContent && (
          <div className="mt-3 pt-3 border-t border-slate-100">{filterContent}</div>
        )}
      </PopoverContent>
    </Popover>
  );
}