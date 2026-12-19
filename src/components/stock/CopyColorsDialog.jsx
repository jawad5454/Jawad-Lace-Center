import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export default function CopyColorsDialog({ open, onOpenChange, colors, onCopy }) {
  const [selected, setSelected] = useState(new Set());

  useEffect(() => {
    if (open && colors.length > 0) setSelected(new Set(colors));
  }, [open]);

  const toggle = (color) => {
    const next = new Set(selected);
    if (next.has(color)) next.delete(color); else next.add(color);
    setSelected(next);
  };
  const toggleAll = () => {
    if (selected.size === colors.length) setSelected(new Set());
    else setSelected(new Set(colors));
  };
  const handleConfirm = () => { onCopy([...selected]); onOpenChange(false); };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Select colors to copy</DialogTitle></DialogHeader>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-slate-500">{selected.size} / {colors.length} selected</span>
          <button onClick={toggleAll} className="text-xs text-slate-500 underline">{selected.size === colors.length ? "Deselect all" : "Select all"}</button>
        </div>
        <div className="max-h-64 overflow-y-auto grid grid-cols-2 gap-2">
          {colors.map((color) => (
            <label key={color} className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
              <input type="checkbox" checked={selected.has(color)} onChange={() => toggle(color)} className="w-4 h-4" />
              <span className="text-sm text-slate-700 truncate">{color}</span>
            </label>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleConfirm} disabled={selected.size === 0}>Copy ({selected.size})</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}