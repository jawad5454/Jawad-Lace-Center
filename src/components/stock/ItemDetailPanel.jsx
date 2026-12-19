import { useState } from "react";
import { ArrowLeft, Undo2, Redo2, Mic, MicOff, Search, X, MoreVertical, Pencil, Copy, Clipboard, ScanLine, Printer, Eraser, Star } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { getControlLayout, getMenuLayout } from "@/lib/layoutConfig";
import AdaptiveMenu from "@/components/ui/AdaptiveMenu";
import { usePermissions } from "@/lib/roles";

export default function ItemDetailPanel({ item, onBack, canUndo, canRedo, onUndo, onRedo, viewMode, onViewModeChange, isListening, onToggleListening, searchQuery, onSearchChange, onEdit, onCopyColors, onPasteColors, onScan, onPrint, onClearQuantities, onSetDefaultViewMode, isDefault, canEditStructure = true }) {
  const { t } = useLanguage();
  const [config] = useState(getControlLayout());
  const [menu] = useState(getMenuLayout());
  const { canManage, canDelete } = usePermissions();
  const labels = config.labels;

  const views = [
    { id: "card", label: "Card" },
    { id: "table", label: "Table" },
    { id: "slideshow", label: "Slide" },
    { id: "carousel3d", label: "3D" },
  ];

  const renderControl = (blockId) => {
    if (config.hidden.includes(blockId)) return null;
    switch (blockId) {
      case "modes":
        return (
          <div key="modes" className="flex items-center gap-0.5 bg-slate-100 rounded-lg p-0.5">
            {views.map((v) => (
              <button key={v.id} onClick={() => onViewModeChange(v.id)}
                className={`px-2 py-1 rounded-md transition-colors ${viewMode === v.id ? "bg-slate-900 text-white" : "text-slate-400"}`}>
                <span className="text-xs font-medium">{v.label}</span>
              </button>
            ))}
            {onToggleListening && (
              <button onClick={onToggleListening}
                className={`p-1.5 rounded-md transition-colors ${isListening ? "bg-red-500 text-white animate-pulse" : "text-slate-400"}`}>
                {isListening ? <MicOff size={16} /> : <Mic size={16} />}
              </button>
            )}
            {onSetDefaultViewMode && (
              <button onClick={onSetDefaultViewMode} title={isDefault ? "Default view mode ✓" : "Set as default view mode"}
                className={`p-1.5 rounded-md transition-colors ${isDefault ? "text-amber-500" : "text-slate-400"}`}>
                <Star size={15} className={isDefault ? "fill-amber-400" : ""} />
              </button>
            )}
          </div>
        );
      case "search":
        return onSearchChange ? (
          <div key="search" className="relative flex-1 min-w-[100px]">
            <Search size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="text" value={searchQuery} onChange={(e) => onSearchChange(e.target.value)} placeholder={labels.search} className="w-full h-8 pr-7 pl-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900" />
            {searchQuery && <button onClick={() => onSearchChange("")} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400"><X size={12} /></button>}
          </div>
        ) : null;
      case "undo":
        return (
          <button key="undo" onClick={onUndo} disabled={!canUndo} className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-100 text-slate-600 disabled:opacity-30 transition-colors">
            <Undo2 size={14} /><span className="text-xs font-medium">{labels.undo}</span>
          </button>
        );
      case "redo":
        return (
          <button key="redo" onClick={onRedo} disabled={!canRedo} className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-100 text-slate-600 disabled:opacity-30 transition-colors">
            <Redo2 size={14} /><span className="text-xs font-medium">{labels.redo}</span>
          </button>
        );
      default:
        return null;
    }
  };

  const buildMenuItems = () => menu.order.map((menuId) => {
    if (menu.hidden.includes(menuId)) return null;
    switch (menuId) {
      case "edit": return canManage && canEditStructure ? { icon: Pencil, label: t("item.edit"), onClick: onEdit } : null;
      case "copyColors": return canManage && canEditStructure ? { icon: Copy, label: t("item.copyColors"), onClick: onCopyColors } : null;
      case "pasteColors": return canManage && canEditStructure ? { icon: Clipboard, label: t("item.pasteColors"), onClick: onPasteColors } : null;
      case "scan": return { icon: ScanLine, label: t("item.scan"), onClick: onScan };
      case "print": return { icon: Printer, label: t("item.print"), onClick: onPrint };
      case "clearQuantities": return canDelete ? { icon: Eraser, label: t("item.clearQuantities"), onClick: onClearQuantities, danger: true } : null;
      default: return null;
    }
  });

  return (
    <div className="mb-2">
      <div className="flex items-center gap-1.5 min-w-0" dir="ltr">
        <button onClick={onBack} className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200 active:scale-95 transition-all shrink-0" title="Back">
          <ArrowLeft size={18} />
        </button>
        <div className="flex-1 min-w-0 flex items-center gap-1.5 flex-wrap justify-end">
          {config.order.map((blockId) => renderControl(blockId))}
          <AdaptiveMenu
            title="Options"
            align="start"
            trigger={<button className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors shrink-0" type="button"><MoreVertical size={16} /></button>}
            items={buildMenuItems()}
          />
        </div>
      </div>
    </div>
  );
}