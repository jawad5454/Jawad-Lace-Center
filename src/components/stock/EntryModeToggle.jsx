import { useState } from "react";

export function useEntryMode() {
  const [entryMethod, setEntryMethodState] = useState(() => {
    try { return localStorage.getItem("entry_method") || "keyboard"; } catch { return "keyboard"; }
  });
  const setEntryMode = (m) => { setEntryMethodState(m); try { localStorage.setItem("entry_method", m); } catch {} };
  return [entryMethod, setEntryMode];
}

export function useButtonStep() {
  const [buttonStep, setButtonStepState] = useState(() => {
    try { return Number(localStorage.getItem("button_step")) || 1; } catch { return 1; }
  });
  const setButtonStep = (v) => { const n = Number(v) || 1; setButtonStepState(n); try { localStorage.setItem("button_step", String(n)); } catch {} };
  return [buttonStep, setButtonStep];
}

export default function EntryModeToggle({ entryMethod, setEntryMode }) {
  const btn = (m, label) => (
    <button type="button" onClick={() => setEntryMode(m)}
      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${entryMethod === m ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-500"}`}>
      {label}
    </button>
  );
  return (
    <div className="flex gap-1.5">
      {btn("read-only", "Read-only")}
      {btn("keyboard", "Keyboard")}
      {btn("buttons", "Buttons")}
    </div>
  );
}