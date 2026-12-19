import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

export default function StrongConfirmDialog({ open, onOpenChange, title, warning, targetName, confirmLabel, onConfirm }) {
  const { t } = useLanguage();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) { setTyped(""); setBusy(false); }
  }, [open, targetName]);

  const canConfirm = typed.trim() === targetName;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setBusy(true);
    try { await onConfirm?.(); onOpenChange(false); } catch (e) {}
    setBusy(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-600">
            <AlertTriangle size={18} /> {title}
          </DialogTitle>
        </DialogHeader>
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700 flex items-start gap-2">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <span>{warning}</span>
        </div>
        <div>
          <p className="text-xs text-slate-600 mb-2">{t("settings.deleteWarning")}</p>
          <p className="text-xs font-bold text-slate-900 mb-1.5">{targetName}</p>
          <Input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={targetName}
            autoFocus
            onKeyDown={(e) => { if (e.key === "Enter" && canConfirm) handleConfirm(); }}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>{t("common.cancel")}</Button>
          <Button variant="destructive" onClick={handleConfirm} disabled={!canConfirm || busy}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : confirmLabel || t("common.delete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}