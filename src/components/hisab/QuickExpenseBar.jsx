import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { db } from "@/lib/offlineDb";
import { useToast } from "@/components/ui/use-toast";
import { EXPENSE_CATEGORIES, todayISO } from "@/lib/hisabDefaults";

export default function QuickExpenseBar({ accounts, onSaved }) {
  const { toast } = useToast();
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [customCat, setCustomCat] = useState("");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef(null);

  const cashAccount = accounts.find((a) => a.kind === "cash") || accounts.find((a) => a.role === "asset");

  useEffect(() => { if (cashAccount) inputRef.current?.focus(); }, [cashAccount]);

  const amt = Number(amount) || 0;
  const finalCat = category === "custom" ? customCat.trim() : category;
  const canSave = amt > 0 && finalCat && !saving && cashAccount;

  const save = async () => {
    if (!canSave) {
      if (amt <= 0) toast({ title: "Amount likhein", variant: "destructive" });
      else if (!finalCat) toast({ title: "Category chunein", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const cat = EXPENSE_CATEGORIES.find((c) => c.label === category);
      await db.HisabTransaction.create({
        type: "expense",
        from_account_id: cashAccount.id,
        from_account_name: cashAccount.name,
        amount: amt,
        category: finalCat,
        savings_potential: cat?.savings || "0",
        date: todayISO(),
      });
      toast({ title: "خرچ محفوظ ✓", duration: 1100 });
      setAmount(""); setCategory(""); setCustomCat("");
      onSaved?.();
      setTimeout(() => inputRef.current?.focus(), 50);
    } catch { toast({ title: "Could not save", variant: "destructive" }); }
    setSaving(false);
  };

  return (
    <div className="relative overflow-hidden rounded-3xl p-5 mb-4 glass border border-white/60 shadow-card">
      <div className="absolute -top-16 -right-12 w-44 h-44 rounded-full bg-indigo-400/15 blur-3xl" />
      <div className="relative">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Quick Expense · جلد خرچ</span>
          {cashAccount && <span className="text-[11px] text-slate-400">from {cashAccount.name}</span>}
        </div>

        <div className="flex items-center gap-3 mb-4">
          <span className="text-2xl font-bold text-slate-400">Rs</span>
          <input
            ref={inputRef}
            type="number"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && canSave) save(); }}
            placeholder="0"
            className="flex-1 bg-transparent text-4xl font-bold font-heading tabular-nums text-slate-900 placeholder-slate-300 focus:outline-none"
            dir="ltr"
          />
        </div>

        <p className="text-[11px] font-semibold text-slate-400 mb-2">Category · کیٹگری</p>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {EXPENSE_CATEGORIES.map((c) => (
            <button
              key={c.label}
              onClick={() => setCategory(category === c.label ? "" : c.label)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border-2 transition-all active:scale-95 ${
                category === c.label
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white border-slate-200 text-slate-600"
              }`}
            >
              {c.label} <span className="opacity-60 ml-0.5">{c.labelUr}</span>
            </button>
          ))}
          <button
            onClick={() => setCategory(category === "custom" ? "" : "custom")}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border-2 transition-all active:scale-95 ${
              category === "custom" ? "bg-indigo-600 text-white border-indigo-600" : "bg-white border-slate-200 text-slate-600"
            }`}
          >
            + Custom
          </button>
        </div>

        <AnimatePresence>
          {category === "custom" && (
            <motion.input
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              value={customCat}
              onChange={(e) => setCustomCat(e.target.value)}
              placeholder="Category naam likhein"
              className="w-full mb-3 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-slate-900"
            />
          )}
        </AnimatePresence>

        <button
          onClick={save}
          disabled={!canSave}
          className="w-full flex items-center justify-center gap-2 btn-cta rounded-2xl py-3.5 font-bold text-base active:scale-[0.98] transition-transform disabled:opacity-40 disabled:shadow-none"
        >
          {saving ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
          {saving ? "Saving…" : "Save · محفوظ"}
        </button>
      </div>
    </div>
  );
}