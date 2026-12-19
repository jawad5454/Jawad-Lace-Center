import { useState, useEffect } from "react";
import { Keyboard, Plus, X, RotateCcw, Check } from "lucide-react";
import { KEY_ACTIONS, loadKeyMap, saveKeyMap, resetKeyMap, describeKey } from "@/lib/keyMapper";
import { useToast } from "@/components/ui/use-toast";

// Settings UI for the app-wide custom key mapper.
export default function KeyMapper() {
  const { toast } = useToast();
  const [map, setMap] = useState({});
  const [capturing, setCapturing] = useState(null); // actionId being captured

  useEffect(() => { setMap(loadKeyMap()); }, []);

  // While capturing an action, the next qualifying keydown assigns it.
  useEffect(() => {
    if (!capturing) return;
    const onKey = (e) => {
      e.preventDefault();
      if (["Shift", "Control", "Alt", "Meta", "Tab", "CapsLock", "Backspace"].includes(e.key)) return;
      const label = describeKey(e);
      if (!label) return;
      setMap((prev) => {
        const next = {};
        for (const [k, v] of Object.entries(prev)) if (v !== capturing) next[k] = v;
        next[label] = capturing;
        return next;
      });
      setCapturing(null);
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [capturing]);

  const clear = (actionId) => {
    setMap((prev) => {
      const next = {};
      for (const [k, v] of Object.entries(prev)) if (v !== actionId) next[k] = v;
      return next;
    });
  };

  const save = () => { saveKeyMap(map); toast({ title: "Key mappings saved · محفوظ ہو گئیں", duration: 1200 }); };
  const reset = () => { resetKeyMap(); setMap({}); toast({ title: "Key mappings cleared", duration: 1200 }); };

  const keyForAction = (actionId) => Object.keys(map).find((k) => map[k] === actionId) || "";

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 mb-3">
      <div className="flex items-center gap-2 mb-2">
        <Keyboard size={18} className="text-slate-400" />
        <h3 className="font-medium text-slate-900 text-sm">Custom Key Mapper · کسٹم کی میپر</h3>
        <button onClick={reset} className="ml-auto flex items-center gap-1 text-xs text-slate-500 bg-slate-100 rounded-lg px-2 py-1">
          <RotateCcw size={12} /> Clear
        </button>
      </div>
      <p className="text-xs text-slate-500 mb-3">
        اپنے فزیکل کی پیڈ کی کسی بھی کلید کو ایک ایکشن سے جوڑیں۔ "Assign" دبائیں پھر کلید دبائیں۔ ٹائپنگ کے دوران یہ کلیدیں بائی پاس ہو جاتی ہیں۔
      </p>
      <div className="flex flex-col gap-1.5">
        {KEY_ACTIONS.map((a) => {
          const key = keyForAction(a.id);
          const isCap = capturing === a.id;
          return (
            <div key={a.id} className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-800 truncate">{a.label}</p>
                <p className="text-[11px] text-slate-400" dir="rtl">{a.urdu}</p>
              </div>
              {isCap ? (
                <button onClick={() => setCapturing(null)} className="text-xs font-semibold bg-emerald-500 text-white rounded-lg px-3 py-1.5 animate-pulse">Press a key…</button>
              ) : key ? (
                <>
                  <span className="text-xs font-bold tabular-nums bg-slate-900 text-white rounded-lg px-2.5 py-1.5 min-w-[3rem] text-center" dir="ltr">{key}</span>
                  <button onClick={() => clear(a.id)} className="flex items-center gap-1 text-xs text-slate-500 bg-slate-100 rounded-lg px-2.5 py-1.5"><X size={12} /> Clear</button>
                </>
              ) : (
                <button onClick={() => setCapturing(a.id)} className="flex items-center gap-1 text-xs font-semibold text-primary border border-primary rounded-lg px-2.5 py-1.5"><Plus size={12} /> Assign</button>
              )}
            </div>
          );
        })}
      </div>
      <button onClick={save} className="w-full mt-3 flex items-center justify-center gap-2 bg-slate-900 text-white rounded-lg py-2.5 text-sm font-bold active:scale-[0.98] transition-transform">
        <Check size={15} /> Save Mappings
      </button>
    </div>
  );
}