import React, { useRef, useState } from "react";
import MMMoneyManagerModal from "./MMMoneyManagerModal";

export default function MMFloatingBackupMenu() {
  const [open, setOpen] = useState(false);
  const [mmOpen, setMmOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [status, setStatus] = useState("");
  const fileInputRef = useRef(null);

  const exportLocal = () => {
    try {
      const data = {};
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k) data[k] = localStorage.getItem(k);
      }
      const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), localStorage: data }, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `jawad-lace-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatus("Backup download ho gaya");
    } catch {
      setStatus("Backup export fail");
    }
  };

  const restoreFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const entries = parsed?.localStorage && typeof parsed.localStorage === "object" ? parsed.localStorage : parsed;
      Object.entries(entries || {}).forEach(([k, v]) => {
        if (typeof v === "string") localStorage.setItem(k, v);
      });
      setStatus("Restore ho gaya — reload karein");
    } catch {
      setStatus("Invalid backup file");
    }
  };

  return (
    <>
      <div className="fixed bottom-20 right-4 z-40 flex flex-col items-end gap-2">
        {open && (
          <div className="w-56 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 space-y-1.5">
            <button
              type="button"
              onClick={() => { setOpen(false); setSetupOpen(false); setMmOpen(true); }}
              className="w-full text-left px-3 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold"
            >
              1. Money Manager
            </button>
            <button
              type="button"
              onClick={() => { setOpen(false); setSetupOpen(true); setMmOpen(true); }}
              className="w-full text-left px-3 py-2 rounded-xl bg-slate-100 text-slate-900 text-xs font-bold"
            >
              2. Naye Dukan Setup
            </button>
            <button
              type="button"
              onClick={exportLocal}
              className="w-full text-left px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
            >
              3. Export Backup (JSON)
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full text-left px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
            >
              4. Restore Backup
            </button>
            {status && <div className="px-2 py-1 text-[11px] font-semibold text-emerald-700">{status}</div>}
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="px-4 py-3 rounded-full bg-slate-950 text-white text-xs font-extrabold shadow-lg"
        >
          {open ? "Band" : "Backup/Restore"}
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={restoreFile}
        className="hidden"
      />

      {mmOpen && (
        <MMMoneyManagerModal
          showSetup={setupOpen}
          onToggleSetup={() => setSetupOpen((v) => !v)}
          onClose={() => setMmOpen(false)}
        />
      )}
    </>
  );
}
