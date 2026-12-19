import { useState, forwardRef } from "react";
import { Check, MoreVertical } from "lucide-react";
import { BACKGROUND_COLORS, getColorBg, getContrastTextColor } from "@/lib/colors";
import { useLongPress } from "@/hooks/useLongPress";
import ColorActionSheet from "@/components/stock/ColorActionSheet";
import LimitHint from "@/components/stock/LimitHint";

export const TEXT_COLORS = [
  { name: "Black", hex: "#000000" }, { name: "White", hex: "#ffffff" },
  { name: "Red", hex: "#dc2626" }, { name: "Blue", hex: "#2563eb" },
  { name: "Green", hex: "#16a34a" }, { name: "Olive", hex: "#ca8a04" },
  { name: "Purple", hex: "#9333ea" }, { name: "Slate", hex: "#64748b" },
];

const ColorQuantityCell = forwardRef(function ColorQuantityCell(
  {
    color, quantity, limit, bgColor, textColor, isFocused, isVoiceActive, highlighted, locked, onToggleLock,
    onQuantityChange, onQuantityEnter, onLimitChange, onBgColorChange,
    onTextColorChange, onRemove, onClear, onFocus, isCustom, step, onStepChange, onRenameColor,
    onLongPressColor, structureLocked = false, limitEditing = false, onLimitOpenEdit, onLimitEnterEdit, onLimitCloseEdit,
  },
  ref
) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const longPress = useLongPress(() => { if (onLongPressColor) onLongPressColor(color); else setSheetOpen(true); });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState("bg");
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(color);

  const handleRename = () => {
    const trimmed = editName.trim();
    if (trimmed && trimmed !== color && onRenameColor) onRenameColor(color, trimmed);
    setEditing(false);
  };

  const effectiveBg = bgColor || getColorBg(color);
  const effectiveText = textColor || getContrastTextColor(effectiveBg);
  const checkColor = getContrastTextColor(effectiveText);

  const qty = Number(quantity) || 0;

  const ringClass = highlighted
    ? "border-pink-500 ring-4 ring-pink-400/50"
    : isVoiceActive
    ? "border-blue-500 ring-4 ring-blue-400/40"
    : isFocused
    ? "border-slate-900 ring-2 ring-slate-900/15"
    : "border-transparent";

  return (
    <div
      className={`relative rounded-3xl p-4 border-2 transition-all ${ringClass}`}
      style={{ backgroundColor: effectiveBg || "#f8fafc" }}
      {...longPress}
    >
      <div className="flex items-center gap-2 mb-2">
        {onClear && (
          <button type="button" onClick={() => qty > 0 && onClear(color)}
            className="w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors"
            style={{ borderColor: effectiveText, backgroundColor: qty > 0 ? effectiveText : "transparent", color: checkColor }}
            title="Clear to 0">
            {qty > 0 && <Check size={12} />}
          </button>
        )}
        {editing ? (
          <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") handleRename(); if (e.key === "Escape") { setEditing(false); setEditName(color); } }} onBlur={handleRename} autoFocus className="flex-1 text-base font-bold bg-card border border-slate-300 rounded px-1.5 py-0.5 focus:outline-none min-w-0 text-foreground" />
        ) : (
          <span className="text-base font-bold flex-1 truncate" style={{ color: effectiveText }}>{color}</span>
        )}
        {!structureLocked && (
        <button type="button" onClick={() => setSheetOpen(true)} className="shrink-0 p-1 rounded-md opacity-70 hover:opacity-100" style={{ color: effectiveText }} title="Options">
          <MoreVertical size={16} />
        </button>
        )}
      </div>
      <input ref={ref} type="number" min="0" value={Number(quantity) > 0 ? quantity : ""} onChange={(e) => onQuantityChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") onQuantityEnter(); }} onFocus={onFocus} placeholder="" readOnly={locked}
        className={`w-full text-center border-2 border-black/20 rounded-2xl py-3 text-2xl font-bold focus:outline-none focus:border-slate-900 bg-card tabular-nums text-foreground ${locked ? "bg-muted cursor-pointer" : ""}`} />
      <div className="mt-2">
        <LimitHint color={color} limit={limit} qty={qty} onChange={onLimitChange} textColor={effectiveText} structureLocked={structureLocked} editing={limitEditing} onOpenEdit={onLimitOpenEdit} onEnterEdit={onLimitEnterEdit} onCloseEdit={onLimitCloseEdit} />
      </div>

      <ColorActionSheet open={sheetOpen} onClose={() => setSheetOpen(false)} color={color} hasQty={qty > 0}
        onRename={onRenameColor && !structureLocked ? () => { setEditName(color); setEditing(true); } : null}
        onBackground={!structureLocked ? () => { setPickerMode("bg"); setPickerOpen(true); } : null}
        onText={!structureLocked ? () => { setPickerMode("text"); setPickerOpen(true); } : null}
        onClear={onClear ? () => onClear(color) : null}
        onDelete={onRemove && !structureLocked ? () => onRemove() : null} />

      {pickerOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setPickerOpen(false)} />
          <div className="absolute z-20 top-full left-0 mt-1 bg-card border border-slate-200 rounded-xl p-2.5 shadow-xl w-52">
            <div className="flex gap-1 mb-2">
              <button type="button" onClick={() => setPickerMode("bg")} className={`flex-1 text-[11px] py-1 rounded-md font-medium ${pickerMode === "bg" ? "bg-slate-900 text-white" : "bg-muted text-slate-600"}`}>Background</button>
              <button type="button" onClick={() => setPickerMode("text")} className={`flex-1 text-[11px] py-1 rounded-md font-medium ${pickerMode === "text" ? "bg-slate-900 text-white" : "bg-muted text-slate-600"}`}>Text</button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(pickerMode === "bg" ? BACKGROUND_COLORS : TEXT_COLORS).map((c) => (
                <button key={c.hex} type="button" onClick={() => { pickerMode === "bg" ? onBgColorChange(c.hex) : onTextColorChange(c.hex); }}
                  className="w-7 h-7 rounded-md border border-slate-200" style={{ backgroundColor: c.hex }} title={c.name} />
              ))}
              <button type="button" onClick={() => { pickerMode === "bg" ? onBgColorChange("") : onTextColorChange(""); }}
                className="w-7 h-7 rounded-md border border-slate-200 bg-card text-[10px] flex items-center justify-center text-slate-400">✕</button>
            </div>
            <input type="color" onChange={(e) => pickerMode === "bg" ? onBgColorChange(e.target.value) : onTextColorChange(e.target.value)} className="w-full h-7 mt-1.5 rounded-md cursor-pointer" />
          </div>
        </>
      )}
    </div>
  );
});

export default ColorQuantityCell;