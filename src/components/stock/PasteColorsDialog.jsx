import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export default function PasteColorsDialog({ open, onOpenChange, clip, siblingCount, onPaste }) {
  const [target, setTarget] = useState("this");

  if (!clip) return null;

  const handleConfirm = () => { onPaste(target); onOpenChange(false); };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Paste Colors</DialogTitle></DialogHeader>
        <p className="text-xs text-slate-500 mb-3">Source: {clip.sourceName}</p>
        <div className="flex flex-col gap-2">
          <label className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${target === "this" ? "border-slate-900 bg-slate-50" : "border-slate-200 hover:bg-slate-50"}`}>
            <input type="radio" checked={target === "this"} onChange={() => setTarget("this")} className="w-4 h-4" />
            <span className="text-sm font-medium text-slate-700">Only this item</span>
          </label>
          <label className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${target === "all" ? "border-slate-900 bg-slate-50" : "border-slate-200 hover:bg-slate-50"}`}>
            <input type="radio" checked={target === "all"} onChange={() => setTarget("all")} className="w-4 h-4" />
            <span className="text-sm font-medium text-slate-700">All items ({siblingCount || 0})</span>
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleConfirm}>Paste</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}