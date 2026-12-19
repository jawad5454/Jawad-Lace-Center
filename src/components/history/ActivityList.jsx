import { useState, useCallback } from "react";
import { Undo2, RotateCcw, Loader2, Plus, Pencil, Trash2, Check, Trash } from "lucide-react";
import { undoActivity, redoActivity, activityLabel } from "@/lib/activityLog";
import { useToast } from "@/components/ui/use-toast";
import { db } from "@/lib/offlineDb";

const RETENTION_DAYS = 30;

const ACTION_META = {
  create: { icon: Plus, color: "text-emerald-600", bg: "bg-emerald-50" },
  update: { icon: Pencil, color: "text-blue-600", bg: "bg-blue-50" },
  delete: { icon: Trash2, color: "text-red-600", bg: "bg-red-50" },
};

const fmtTime = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  if (isNaN(dt)) return "";
  const now = new Date();
  const diff = (now - dt) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

export default function ActivityList({ activities, onChanged }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState({});
  const [clearing, setClearing] = useState(false);

  const run = useCallback(async (activity, fn, label) => {
    setBusy((prev) => ({ ...prev, [activity.id]: true }));
    try {
      const res = await fn(activity);
      if (res.success) {
        toast({ title: res.warning ? `${label} done` : `${label} successful`, description: res.warning, duration: 2500 });
        onChanged?.();
      } else {
        toast({ title: `${label} failed`, description: res.error, variant: "destructive" });
      }
    } catch (e) {
      toast({ title: `${label} failed`, variant: "destructive" });
    }
    setBusy((prev) => { const n = { ...prev }; delete n[activity.id]; return n; });
  }, [toast, onChanged]);

  // Purge activity entries older than RETENTION_DAYS that are already undone or have no undo value (#7).
  const clearOld = useCallback(async () => {
    if (!confirm(`Delete activity entries older than ${RETENTION_DAYS} days? This cannot be undone.`)) return;
    setClearing(true);
    try {
      const cutoff = new Date(Date.now() - RETENTION_DAYS * 86400000).toISOString();
      await db.ActivityLog.deleteMany({ created_date: { $lt: cutoff } });
      toast({ title: "Old activity cleared", duration: 1500 });
      onChanged?.();
    } catch (e) {
      toast({ title: "Could not clear old activity", variant: "destructive" });
    }
    setClearing(false);
  }, [toast, onChanged]);

  if (!activities || activities.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <RotateCcw size={40} className="mx-auto mb-2 text-slate-300" />
        <p className="text-sm">No recent activity · ابھی کوئی سرگرمی نہیں</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {activities.length > 0 && (
        <div className="flex justify-end mb-1">
          <button onClick={clearOld} disabled={clearing}
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground bg-secondary rounded-lg px-3 py-1.5 active:scale-95 transition-transform disabled:opacity-50">
            {clearing ? <Loader2 size={13} className="animate-spin" /> : <Trash size={13} />} Clear {RETENTION_DAYS}d+
          </button>
        </div>
      )}
      {activities.map((a) => {
        const meta = ACTION_META[a.action] || ACTION_META.update;
        const Icon = meta.icon;
        const isBusy = !!busy[a.id];
        const isUndone = !!a.is_undone;
        return (
          <div key={a.id} className={`flex items-center gap-3 bg-card border border-border rounded-xl p-3 ${isUndone ? "opacity-50" : ""}`}>
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${meta.bg}`}>
              <Icon size={16} className={meta.color} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{activityLabel(a)}</p>
              <p className="text-[11px] text-muted-foreground truncate">
                {fmtTime(a.created_date)}
                {isUndone && <span className="ml-1.5 text-amber-600 font-medium">· Undone</span>}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {isBusy ? (
                <Loader2 size={16} className="animate-spin text-muted-foreground" />
              ) : isUndone ? (
                <button onClick={() => run(a, redoActivity, "Redo")} title="Redo"
                  className="flex items-center gap-1 text-xs font-medium text-primary bg-primary/10 rounded-lg px-2.5 py-1.5 active:scale-95 transition-transform">
                  <RotateCcw size={13} /> Redo
                </button>
              ) : (
                <button onClick={() => run(a, undoActivity, "Undo")} title="Undo"
                  className="flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-50 rounded-lg px-2.5 py-1.5 active:scale-95 transition-transform">
                  <Undo2 size={13} /> Undo
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}