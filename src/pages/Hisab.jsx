import { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import BackButton from "@/components/BackButton";
import { db } from "@/lib/offlineDb";
import { ArrowRight, PieChart, Store, Wallet, ArrowLeftRight } from "lucide-react";
import { DEFAULT_ACCOUNTS, computeAccountBalance, SAVINGS_POTENTIAL_OPTIONS, formatRs } from "@/lib/hisabDefaults";
import { useToast } from "@/components/ui/use-toast";
import ReconcileSaleDialog from "@/components/hisab/ReconcileSaleDialog";
import AccountManageDialog from "@/components/hisab/AccountManageDialog";
import HawalaDialog from "@/components/hisab/HawalaDialog";
import QuickExpenseBar from "@/components/hisab/QuickExpenseBar";
import ComparisonTrendChart from "@/components/hisab/ComparisonTrendChart";
import { AnimatedCounter, FloatIn } from "@/components/ui/motion";

export default function Hisab() {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showReconcile, setShowReconcile] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [showHawala, setShowHawala] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const loadAccounts = useCallback(async () => {
    let data = await db.HisabAccount.list("sort_order", 100);
    if (data.length === 0 && !seeding) {
      setSeeding(true);
      try {
        await db.HisabAccount.bulkCreate(DEFAULT_ACCOUNTS);
        data = await db.HisabAccount.list("sort_order", 100);
      } catch (e) { toast({ title: "Could not set up accounts", variant: "destructive" }); }
      setSeeding(false);
    }
    setAccounts(data);
    return data;
  }, [seeding, toast]);

  const loadTransactions = useCallback(async () => {
    const data = await db.HisabTransaction.list("-date", 500);
    setTransactions(data);
    return data;
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try { await loadAccounts(); await loadTransactions(); }
      catch (e) { toast({ title: "Could not load hisab", variant: "destructive" }); }
      setLoading(false);
    })();
    const unsub = db.HisabTransaction.subscribe((event) => {
      if (event.type === "create") setTransactions((prev) => [event.data, ...prev].slice(0, 500));
      if (event.type === "delete") setTransactions((prev) => prev.filter((t) => t.id !== event.data.id));
    });
    return unsub;
  }, []);

  const balances = useMemo(() => {
    const map = {};
    accounts.forEach((a) => { map[a.id] = computeAccountBalance(a, transactions); });
    return map;
  }, [accounts, transactions]);

  const totalValue = useMemo(() => {
    let net = 0;
    accounts.forEach((a) => { const b = balances[a.id] || 0; net += a.role === "liability" ? -b : b; });
    return net;
  }, [accounts, balances]);

  const assets = accounts.filter((a) => a.role === "asset").reduce((s, a) => s + (balances[a.id] || 0), 0);
  const liabilities = accounts.filter((a) => a.role === "liability").reduce((s, a) => s + (balances[a.id] || 0), 0);

  const savingsSummary = useMemo(() => {
    const sum = { "100": 0, "50": 0, "0": 0 };
    transactions.forEach((t) => { if (t.type === "expense" && t.savings_potential) sum[t.savings_potential] = (sum[t.savings_potential] || 0) + (Number(t.amount) || 0); });
    return sum;
  }, [transactions]);

  const recent = useMemo(() => transactions.slice(0, 8), [transactions]);

  const refresh = async () => { await loadAccounts(); await loadTransactions(); };

  if (loading) return (<div className="flex items-center justify-center h-64"><div className="w-7 h-7 border-3 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <BackButton className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200 shrink-0" />
          <h2 className="text-xl font-bold font-heading text-slate-900 truncate">Hisab · حساب</h2>
        </div>
        <button onClick={() => setShowManage(true)} className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200"><PieChart size={18} /></button>
      </div>

      {/* Total value hero */}
      <FloatIn className="relative overflow-hidden rounded-3xl p-6 mb-4 text-white shadow-premium">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700" />
        <div className="absolute -top-20 -right-16 w-52 h-52 rounded-full bg-fuchsia-400/30 blur-3xl animate-float-slow" />
        <div className="relative">
          <div className="flex items-center gap-2 mb-1"><Wallet size={18} className="opacity-80" /><span className="text-sm opacity-80">Total Value · کل مالیت</span></div>
          <p className="text-3xl font-bold font-heading tabular-nums"><AnimatedCounter value={totalValue} duration={1} prefix="Rs " /></p>
          <div className="flex gap-4 mt-3 text-xs">
            <div><span className="opacity-60">Assets</span> <span className="font-semibold tabular-nums">{formatRs(assets)}</span></div>
            <div><span className="opacity-60">Liabilities</span> <span className="font-semibold tabular-nums">{formatRs(liabilities)}</span></div>
          </div>
        </div>
      </FloatIn>

      {/* Quick expense — the main fast entry */}
      <QuickExpenseBar accounts={accounts} onSaved={refresh} />

      {/* Two big secondary actions */}
      <div className="grid grid-cols-2 gap-2.5 mb-4">
        <button onClick={() => setShowReconcile(true)} className="flex items-center justify-center gap-2 bg-emerald-500 text-white rounded-2xl py-3.5 font-bold text-sm active:scale-[0.98] transition-transform shadow-card">
          <Store size={18} /> Daily Sale · فروخت
        </button>
        <button onClick={() => setShowHawala(true)} className="flex items-center justify-center gap-2 bg-white border border-slate-200 text-slate-700 rounded-2xl py-3.5 font-bold text-sm active:scale-[0.98] transition-transform">
          <ArrowLeftRight size={18} /> Hawala · حوالہ
        </button>
      </div>

      {/* Comparison trend */}
      <div className="mb-4">
        <ComparisonTrendChart transactions={transactions} accounts={accounts} />
      </div>

      {/* Accounts grid */}
      <div className="mb-4">
        <h3 className="text-sm font-bold text-slate-500 mb-3">Accounts · اکاؤنٹس</h3>
        <div className="grid grid-cols-2 gap-2.5">
          {accounts.map((a) => (
            <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-3.5">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: a.color }} />
                <span className="text-xs font-medium text-slate-500 truncate">{a.name}</span>
              </div>
              <p className={`font-bold font-heading tabular-nums text-lg ${(balances[a.id] || 0) < 0 ? "text-red-500" : "text-slate-900"}`}>{formatRs(balances[a.id] || 0)}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Savings potential summary */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-4">
        <h3 className="text-sm font-bold text-slate-700 mb-3">Savings Potential · بچت کی گنجائش</h3>
        <div className="space-y-2">
          {SAVINGS_POTENTIAL_OPTIONS.map((opt) => (
            <div key={opt.value} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: opt.color }} />
                <span className="text-xs text-slate-600">{opt.label}</span>
              </div>
              <span className="text-sm font-bold tabular-nums text-slate-900">{formatRs(savingsSummary[opt.value] || 0)}</span>
            </div>
          ))}
        </div>
        {(savingsSummary["100"] || 0) > 0 && (
          <p className="text-[11px] text-amber-700 mt-2.5 bg-amber-50 rounded-lg px-2.5 py-1.5">
            {formatRs(savingsSummary["100"])} could have been saved — control this next time.
          </p>
        )}
      </div>

      {/* Recent transactions */}
      <div className="mb-4">
        <h3 className="text-sm font-bold text-slate-500 mb-3">Recent · حالیہ اندراج</h3>
        {recent.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <Wallet size={36} className="text-slate-300 mx-auto mb-2" />
            <p className="text-slate-500 text-sm">No entries yet — amount likh kar shuru karein.</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            {recent.map((tx) => {
              const acc = tx.type === "expense" ? tx.from_account_name : tx.to_account_name;
              return (
                <div key={tx.id} className="flex items-center justify-between px-3.5 py-3 border-b border-slate-100 last:border-0">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {tx.type === "transfer" ? `${tx.from_account_name} → ${tx.to_account_name}` : acc}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {tx.type === "income" ? "Income" : tx.type === "expense" ? "Expense" : "Transfer"}
                      {tx.category ? ` · ${tx.category}` : ""} · {tx.date}
                    </p>
                  </div>
                  <span className={`text-sm font-bold tabular-nums ${tx.type === "expense" ? "text-red-500" : "text-emerald-600"}`}>
                    {tx.type === "expense" ? "−" : "+"}{formatRs(Number(tx.amount) || 0)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ReconcileSaleDialog open={showReconcile} onOpenChange={setShowReconcile} accounts={accounts} onSaved={refresh} />
      <AccountManageDialog open={showManage} onOpenChange={setShowManage} accounts={accounts} onChanged={refresh} />
      <HawalaDialog open={showHawala} onOpenChange={setShowHawala} accounts={accounts} onSaved={refresh} />
    </div>
  );
}