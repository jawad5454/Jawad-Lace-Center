import { useState } from "react";
import { Undo2, Redo2, Mic, MicOff, Search, X } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { getControlLayout } from "@/lib/layoutConfig";

export default function UndoRedoBar({ canUndo, canRedo, onUndo, onRedo, saveStatus, viewMode, onViewModeChange, sortMode, onSortModeChange, isListening, onToggleListening, searchQuery, onSearchChange }) {
  const { t } = useLanguage();
  const [config] = useState(getControlLayout());
  const labels = config.labels;
  const views = [
    { id: "card", labelKey: "card" },
    { id: "table", labelKey: "table" },
    { id: "slideshow", labelKey: "slideshow" },
  ];

  const renderBlock = (blockId) => {
    if (config.hidden.includes(blockId)) return null;
    switch (blockId) {
      case "redo":
        return (
          <button key="redo" onClick={onRedo} disabled={!canRedo} className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
            <Redo2 size={14} /><span className="text-xs font-medium">{labels.redo}</span>
          </button>
        );
      case "modes":
        return (
          <div key="modes" className="flex items-center gap-0.5 bg-white border border-slate-200 rounded-lg p-0.5">
            {views.map((v) => (
              <button key={v.id} onClick={() => onViewModeChange(v.id)}
                className={`px-2 py-1.5 rounded-md transition-colors ${viewMode === v.id ? "bg-slate-900 text-white" : "text-slate-400 hover:text-slate-600"}`}>
                <span className="text-xs font-medium">{labels[v.labelKey]}</span>
              </button>
            ))}
            {onToggleListening && (
              <button onClick={onToggleListening} title={t("voice.title")}
                className={`p-1.5 rounded-md transition-colors ${isListening ? "bg-red-500 text-white animate-pulse" : "text-slate-400 hover:text-slate-600"}`}>
                {isListening ? <MicOff size={16} /> : <Mic size={16} />}
              </button>
            )}
          </div>
        );
      case "sort":
        return onSortModeChange ? (
          <div key="sort" className="flex gap-0.5 bg-white border border-slate-200 rounded-lg p-0.5">
            <button onClick={() => onSortModeChange("priority")}
              className={`px-2 py-1.5 rounded-md transition-colors ${sortMode === "priority" ? "bg-slate-900 text-white" : "text-slate-400 hover:text-slate-600"}`}>
              <span className="text-xs font-medium">{labels.priority}</span>
            </button>
            <button onClick={() => onSortModeChange("sort")}
              className={`px-2 py-1.5 rounded-md transition-colors ${sortMode === "sort" ? "bg-slate-900 text-white" : "text-slate-400 hover:text-slate-600"}`}>
              <span className="text-xs font-medium">{labels.order}</span>
            </button>
          </div>
        ) : null;
      case "search":
        return onSearchChange ? (
          <div key="search" className="relative flex-1 min-w-[120px] max-w-[180px]">
            <Search size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input type="text" value={searchQuery} onChange={(e) => onSearchChange(e.target.value)} placeholder={labels.search} className="w-full h-8 pr-8 pl-3 text-xs border-2 border-slate-200 rounded-lg focus:outline-none focus:border-slate-900" />
            {searchQuery && <button onClick={() => onSearchChange("")} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X size={12} /></button>}
          </div>
        ) : null;
      case "undo":
        return (
          <button key="undo" onClick={onUndo} disabled={!canUndo} className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
            <Undo2 size={14} /><span className="text-xs font-medium">{labels.undo}</span>
          </button>
        );
      default:
        return null;
    }
  };

  return (
    <div className="mb-4">
      {/* Small saved message above the row */}
      <div className="flex justify-center mb-1 h-4">
        {saveStatus === "saving" && <span className="text-[10px] text-slate-400">{t("common.saving")}</span>}
        {saveStatus === "saved" && <span className="text-[10px] text-emerald-500">{t("common.saved")}</span>}
        {saveStatus === "pending" && <span className="text-[10px] text-amber-500">{t("common.editing")}</span>}
      </div>

      {/* Row: renders blocks in configured order */}
      <div className="flex items-center gap-2 flex-wrap" dir="rtl">
        {config.order.map((blockId) => renderBlock(blockId))}
      </div>
    </div>
  );
}