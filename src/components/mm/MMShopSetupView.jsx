import React, { useState, useEffect } from "react";

const INITIAL_TASKS = [
  { id: 1, phase: "Phase 1: Dhancha & Hifazat", title: "Dukan ka shutter aage nikalna", done: false },
  { id: 2, phase: "Phase 1: Dhancha & Hifazat", title: "Pillar glass shelves ke kinaron par side guard lagana", done: false },
  { id: 3, phase: "Phase 1: Dhancha & Hifazat", title: "Tooti hui sheeshe ki almariyon ki marammat", done: false },
  { id: 4, phase: "Phase 1: Dhancha & Hifazat", title: "Shop front par naya board lagana (customer shift)", done: false },
  { id: 5, phase: "Phase 2: Saman & Thakan Kam Karna", title: "9-foot unche khanon mein sirf extra stock rakhna, rozana saman 3-6ft mein lana", done: false },
  { id: 6, phase: "Phase 2: Saman & Thakan Kam Karna", title: "Konon wali rolling almariyon ki jagah zyada saman wali shelves set karna", done: false },
  { id: 7, phase: "Phase 2: Saman & Thakan Kam Karna", title: "Har khane par category label lagana taake saman foran mile", done: false },
  { id: 8, phase: "Phase 3: Counter & Nazar", title: "Lohe ke frame aur glass top wala naya counter banwana", done: false },
  { id: 9, phase: "Phase 3: Counter & Nazar", title: "Counter ke peeche uncha step platform rakhna (back customers par nazar)", done: false },
  { id: 10, phase: "Phase 4: Hisab & Tech", title: "1-Oct-2026 se baqi hisab roz 30 min de kar mukammal karna", done: false },
  { id: 11, phase: "Phase 4: Hisab & Tech", title: "Naye dukan mein CCTV camera setup", done: false },
  { id: 12, phase: "Phase 4: Hisab & Tech", title: "POS billing machine aur shop app ke baqi kaam", done: false },
  { id: 13, phase: "Phase 4: Hisab & Tech", title: "Internet business (jawad.net) setup plan", done: false }
];

export default function MMShopSetupView({ onClose }) {
  const [tasks, setTasks] = useState(() => {
    try {
      const s = localStorage.getItem("jlc_setup_tasks_v1");
      return s ? JSON.parse(s) : INITIAL_TASKS;
    } catch {
      return INITIAL_TASKS;
    }
  });
  const [newTitle, setNewTitle] = useState("");
  const [newPhase, setNewPhase] = useState("Phase 1: Dhancha & Hifazat");

  useEffect(() => {
    try { localStorage.setItem("jlc_setup_tasks_v1", JSON.stringify(tasks)); } catch {}
  }, [tasks]);

  const toggleTask = (id) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const addTask = (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setTasks((prev) => [...prev, { id: Date.now(), phase: newPhase, title: newTitle.trim(), done: false }]);
    setNewTitle("");
  };

  const phases = Array.from(new Set(tasks.map((t) => t.phase)));
  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <div className="fixed inset-0 z-50 bg-background overflow-y-auto p-3 space-y-3 pb-24">
      <div className="flex items-center justify-between bg-card border border-border rounded-xl p-3 sticky top-0 z-10">
        <strong className="text-sm">Naye Dukan Setup ({doneCount}/{tasks.length})</strong>
        {onClose && (
          <button type="button" onClick={onClose} className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold">
            Band Karo
          </button>
        )}
      </div>
      <form onSubmit={addTask} className="bg-card border border-border rounded-xl p-3 space-y-2">
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Naya kaam likhein..."
          className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
        />
        <div className="flex gap-2">
          <select
            value={newPhase}
            onChange={(e) => setNewPhase(e.target.value)}
            className="flex-1 px-2 py-2 rounded-lg border border-border bg-background text-xs font-semibold"
          >
            <option value="Phase 1: Dhancha & Hifazat">Phase 1: Dhancha & Hifazat</option>
            <option value="Phase 2: Saman & Thakan Kam Karna">Phase 2: Saman & Thakan Kam Karna</option>
            <option value="Phase 3: Counter & Nazar">Phase 3: Counter & Nazar</option>
            <option value="Phase 4: Hisab & Tech">Phase 4: Hisab & Tech</option>
          </select>
          <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold">
            Add
          </button>
        </div>
      </form>
      {phases.map((ph) => (
        <div key={ph} className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="px-3 py-2 bg-slate-50 border-b border-border text-xs font-extrabold">{ph}</div>
          <div className="divide-y divide-border">
            {tasks.filter((t) => t.phase === ph).map((item) => (
              <label key={item.id} className="flex items-start gap-2.5 px-3 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => toggleTask(item.id)}
                  className="mt-1"
                />
                <span className={`text-xs ${item.done ? "line-through text-muted-foreground" : "font-semibold"}`}>{item.title}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
