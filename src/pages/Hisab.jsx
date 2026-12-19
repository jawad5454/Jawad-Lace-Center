import { useState, useEffect, useMemo, useCallback } from "react";
import BackButton from "@/components/BackButton";
import { db } from "@/lib/offlineDb";
import { PieChart, Store, Wallet, ArrowLeftRight, ArrowDownLeft, ArrowUpRight, Search, ChevronRight, Eye, EyeOff, ChartNoAxesCombined } from "lucide-react";
import { DEFAULT_ACCOUNTS, computeAccountBalance, computeAccountBalanceBeforeDate, computeAccountBalanceForPeriod, SAVINGS_POTENTIAL_OPTIONS, formatRs } from "@/lib/hisabDefaults";
import { useToast } from "@/components/ui/use-toast";
import ReconcileSaleDialog from "@/components/hisab/ReconcileSaleDialog";
import AccountManageDialog from "@/components/hisab/AccountManageDialog";
import HawalaDialog from "@/components/hisab/HawalaDialog";
import QuickExpenseBar from "@/components/hisab/QuickExpenseBar";
import ComparisonTrendChart from "@/components/hisab/ComparisonTrendChart";
import { AnimatedCounter } from "@/components/ui/motion";

const money = (v) => formatRs(Number(v) || 0);
const todayKey = () => new Date().toISOString().slice(0, 10);

export default function Hisab() {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showReconcile, setShowReconcile] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [showHawala, setShowHawala] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [period, setPeriod] = useState("month");
  const [section, setSection] = useState("overview");
  const [query, setQuery] = useState("");
  const [balanceVisible, setBalanceVisible] = useState(true);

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
      if (event.type === "create") setTransactions((prev) => [event.data, ...prev.filter((t) => t.id !== event.data.id)].slice(0, 500));
      if (event.type === "delete") setTransactions((prev) => prev.filter((t) => t.id !== event.data.id));
      if (event.type === "update") setTransactions((prev) => prev.map((t) => t.id === event.data.id ? event.data : t));
    });
    return unsub;
  }, []);

  const balances = useMemo(() => {
    const map = {};
    accounts.forEach((a) => { map[a.id] = computeAccountBalance(a, transactions); });
    return map;
  }, [accounts, transactions]);

  const totalValue = useMemo(() => accounts.reduce((net, a) => {
    const balance = balances[a.id] || 0;
    return net + (a.role === "liability" ? -balance : balance);
  }, 0), [accounts, balances]);

  const assets = accounts.filter((a) => a.role === "asset").reduce((s, a) => s + (balances[a.id] || 0), 0);
  const liabilities = accounts.filter((a) => a.role === "liability").reduce((s, a) => s + (balances[a.id] || 0), 0);

  const periodTransactions = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    if (period === "today") start.setTime(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime());
    if (period === "week") start.setTime(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime());
    if (period === "year") start.setTime(new Date(now.getFullYear(), 0, 1).getTime());
    return transactions.filter((tx) => {
      const d = new Date(`${tx.date || todayKey()}T00:00:00`);
      return !Number.isNaN(d.getTime()) && d >= start && d <= new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
    });
  }, [transactions, period]);

  const carryOverRange = useMemo(() => {
    const now = new Date();
    const today = todayKey();
    if (period === "today") return { start: today, end: today, label: "Today" };
    if (period === "week") {
      const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      return { start: startDate.toISOString().slice(0, 10), end: today, label: "Last 7 Days" };
    }
    if (period === "year") {
      return { start: `${now.getFullYear()}-01-01`, end: today, label: "This Year" };
    }
    const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    return { start, end: today, label: "This Month" };
  }, [period]);

  const carryOverRows = useMemo(() => accounts.map((account) => ({
    account,
    opening: computeAccountBalanceBeforeDate(account, transactions, carryOverRange.start),
    closing: computeAccountBalanceForPeriod(account, transactions, carryOverRange.start, carryOverRange.end),
  })), [accounts, transactions, carryOverRange]);

  const totals = useMemo(() => periodTransactions.reduce((sum, tx) => {
    const amount = Number(tx.amount) || 0;
    if (tx.type === "income") sum.income += amount;
    if (tx.type === "expense") sum.expense += amount;
    return sum;
  }, { income: 0, expense: 0 }), [periodTransactions]);

  const savingsSummary = useMemo(() => {
    const sum = { "100": 0, "50": 0, "0": 0 };
    transactions.forEach((t) => { if (t.type === "expense" && t.savings_potential) sum[t.savings_potential] = (sum[t.savings_potential] || 0) + (Number(t.amount) || 0); });
    return sum;
  }, [transactions]);

  const recent = useMemo(() => {
    const source = section === "transactions" ? transactions : periodTransactions;
    const normalized = query.trim().toLowerCase();
    return source.filter((tx) => !normalized || [tx.description, tx.category, tx.note, tx.from_account_name, tx.to_account_name, tx.date].some((v) => String(v || "").toLowerCase().includes(normalized))).slice(0, section === "transactions" ? 100 : 8);
  }, [transactions, periodTransactions, query, section]);

  const refresh = async () => { await loadAccounts(); await loadTransactions(); };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-7 h-7 border-4 border-emerald-100 border-t-emerald-600 rounded-full animate-spin" /></div>;

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-5">
      <header className="flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2 min-w-0">
          <BackButton className="p-2.5 rounded-2xl bg-white border border-slate-200 text-slate-700 active:bg-slate-100 shrink-0" />
          <div className="min-w-0"><p className="text-[10px] uppercase tracking-[.18em] font-extrabold text-emerald-700">Money Manager</p><h2 className="text-xl font-extrabold text-slate-900 truncate">Hisab <span className="text-slate-500 font-semibold">· حساب</span></h2></div>
        </div>
        <button aria-label="Manage accounts" onClick={() => setShowManage(true)} className="p-3 rounded-2xl bg-white border border-slate-200 text-slate-700 active:scale-95"><PieChart size={19} /></button>
      </header>

      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-600 p-5 text-white shadow-lg shadow-emerald-900/10">
        <div className="absolute -right-12 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" /><div className="absolute -bottom-16 left-1/3 h-36 w-36 rounded-full bg-teal-300/15 blur-2xl" />
        <div className="relative">
          <div className="flex items-center justify-between"><div className="flex items-center gap-2 text-emerald-50/90 text-sm font-semibold"><Wallet size={17}/><span>Net Worth · کل مالیت</span></div><button aria-label="Toggle balance visibility" onClick={() => setBalanceVisible((v) => !v)} className="rounded-xl p-2 bg-white/10">{balanceVisible ? <Eye size={17}/> : <EyeOff size={17}/>}</button></div>
          <div className="mt-2 text-[30px] leading-tight tracking-tight font-extrabold tabular-nums">{balanceVisible ? <AnimatedCounter value={totalValue} duration={0.8} prefix="Rs " /> : "••••••••"}</div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/10 border border-white/10 p-3"><div className="flex items-center gap-1.5 text-xs text-emerald-50/80"><ArrowDownLeft size={15}/> Assets</div><p className="mt-1 font-bold text-sm tabular-nums">{balanceVisible ? money(assets) : "••••••"}</p></div>
            <div className="rounded-2xl bg-white/10 border border-white/10 p-3"><div className="flex items-center gap-1.5 text-xs text-emerald-50/80"><ArrowUpRight size={15}/> Liabilities</div><p className="mt-1 font-bold text-sm tabular-nums">{balanceVisible ? money(liabilities) : "••••••"}</p></div>
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-white border border-slate-200 p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-3"><h3 className="text-sm font-extrabold text-slate-800">Cash flow · آمدن خرچ</h3><div className="flex gap-1 rounded-xl bg-slate-100 p-1">{[{id:"today",label:"Today"},{id:"week",label:"7D"},{id:"month",label:"Month"},{id:"year",label:"Year"}].map((p)=><button key={p.id} onClick={()=>setPeriod(p.id)} className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${period===p.id?"bg-emerald-700 text-white shadow-sm":"text-slate-500"}`}>{p.label}</button>)}</div></div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-emerald-50 p-3.5"><div className="flex items-center gap-1.5 text-emerald-700 text-xs font-bold"><ArrowDownLeft size={16}/> Income</div><div className="mt-1 text-base font-extrabold text-emerald-800 tabular-nums">{money(totals.income)}</div></div>
          <div className="rounded-2xl bg-rose-50 p-3.5"><div className="flex items-center gap-1.5 text-rose-700 text-xs font-bold"><ArrowUpRight size={16}/> Expense</div><div className="mt-1 text-base font-extrabold text-rose-800 tabular-nums">{money(totals.expense)}</div></div>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs"><span className="text-slate-500">Net cash flow</span><span className={`font-extrabold tabular-nums ${totals.income-totals.expense>=0?"text-emerald-700":"text-rose-600"}`}>{money(totals.income-totals.expense)}</span></div>
      </section>

      <section className="rounded-3xl bg-white border border-slate-200 p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-800">Account Balance Carry Over · بیلنس منتقلی</h3>
            <p className="mt-0.5 text-[10px] font-semibold text-slate-500">{carryOverRange.label} · Opening → Closing</p>
          </div>
          <span className="rounded-xl bg-emerald-50 px-2.5 py-1.5 text-[10px] font-extrabold text-emerald-700">AUTO</span>
        </div>
        <div className="space-y-2">
          {carryOverRows.map(({ account, opening, closing }) => (
            <div key={account.id} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-xs font-extrabold text-slate-800">{account.name_urdu || account.name}</span>
                <span className={`shrink-0 text-xs font-extrabold tabular-nums ${closing >= 0 ? "text-emerald-700" : "text-rose-600"}`}>{balanceVisible ? money(closing) : "••••••"}</span>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
                <span>Opening Carry Over</span>
                <span className="font-bold tabular-nums">{balanceVisible ? money(opening) : "••••••"}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                <span>Closing Balance</span>
                <span className="font-bold tabular-nums">{balanceVisible ? money(closing) : "••••••"}</span>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
          Carry Over is calculated from starting balances and dated transactions. No extra transactions are created, so amounts are not double-counted.
        </p>
      </section>

      <QuickExpenseBar accounts={accounts} onSaved={refresh} />

      <section className="grid grid-cols-2 gap-3">
        <button onClick={() => setShowReconcile(true)} className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-white py-3.5 font-extrabold text-sm shadow-sm active:scale-[.98]"><Store size={18}/> Daily Sale · فروخت</button>
        <button onClick={() => setShowHawala(true)} className="flex items-center justify-center gap-2 rounded-2xl bg-white border border-slate-200 text-slate-800 py-3.5 font-extrabold text-sm active:scale-[.98]"><ArrowLeftRight size={18}/> Transfer · حوالہ</button>
      </section>

      <section className="rounded-3xl bg-white border border-slate-200 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3"><h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2"><ChartNoAxesCombined size={17} className="text-emerald-700"/> Trends & Comparison</h3><span className="text-[10px] font-bold text-slate-400">ANALYTICS</span></div>
        <ComparisonTrendChart transactions={transactions} accounts={accounts} />
      </section>

      <section>
        <div className="flex items-center justify-between mb-3"><div><h3 className="text-sm font-extrabold text-slate-800">My Accounts · اکاؤنٹس</h3><p className="text-[11px] text-slate-500 mt-0.5">Account-wise available balance</p></div><button onClick={() => setShowManage(true)} className="flex items-center gap-1 text-xs font-bold text-emerald-700">Manage <ChevronRight size={15}/></button></div>
        <div className="grid grid-cols-2 gap-2.5">{accounts.map((a)=><button key={a.id} onClick={()=>{setSection("transactions");setQuery(a.name||"");}} className="text-left rounded-2xl bg-white border border-slate-200 p-3.5 active:scale-[.99]">
          <div className="flex items-center gap-2 mb-2"><span className="h-2.5 w-2.5 rounded-full shrink-0" style={{backgroundColor:a.color||"#059669"}}/><span className="text-xs font-semibold text-slate-500 truncate">{a.name}</span></div><p className={`text-base font-extrabold tabular-nums ${(balances[a.id]||0)<0?"text-rose-600":"text-slate-900"}`}>{balanceVisible?money(balances[a.id]||0):"••••••"}</p>
        </button>)}</div>
      </section>

      <section className="rounded-3xl bg-white border border-slate-200 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3"><h3 className="text-sm font-extrabold text-slate-800">Savings Potential · بچت</h3><span className="text-[10px] font-bold text-slate-400">ALL TIME</span></div>
        <div className="space-y-3">{SAVINGS_POTENTIAL_OPTIONS.map((opt)=><div key={opt.value}><div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2 text-xs font-semibold text-slate-600"><span className="w-2.5 h-2.5 rounded-full" style={{backgroundColor:opt.color}}/>{opt.label}</div><span className="text-xs font-extrabold text-slate-800 tabular-nums">{money(savingsSummary[opt.value]||0)}</span></div></div>)}</div>
        {(savingsSummary["100"]||0)>0&&<p className="text-[11px] text-amber-800 mt-3 bg-amber-50 rounded-xl px-3 py-2">{money(savingsSummary["100"])} could have been saved. Keep an eye on avoidable expenses.</p>}
      </section>

      <section>
        <div className="flex items-center justify-between gap-2 mb-3"><div><h3 className="text-sm font-extrabold text-slate-800">{section==="transactions"?"Transactions · تمام اندراج":"Recent Transactions · حالیہ"}</h3><p className="text-[11px] text-slate-500 mt-0.5">{section==="transactions"?"Search your transaction history":"Your latest activity"}</p></div><button onClick={()=>{setSection(section==="overview"?"transactions":"overview");setQuery("");}} className="text-xs font-bold text-emerald-700">{section==="overview"?"View all":"Overview"}</button></div>
        {section==="transactions"&&<div className="relative mb-3"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Search description, category, account..." className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-9 pr-3 text-sm outline-none focus:border-emerald-500"/></div>}
        {recent.length===0?<div className="rounded-3xl border border-slate-200 bg-white p-8 text-center"><Wallet size={32} className="mx-auto mb-2 text-slate-300"/><p className="text-sm text-slate-500">No transactions found.</p></div>:<div className="rounded-3xl border border-slate-200 bg-white overflow-hidden divide-y divide-slate-100">{recent.map((tx)=>{
          const label=tx.description||tx.category||(tx.type==="transfer"?`${tx.from_account_name||"Account"} → ${tx.to_account_name||"Account"}`:tx.type==="income"?"Income":"Expense");
          const positive=tx.type==="income"||tx.type==="transfer";
          const sign=tx.type==="expense"?"−":"+";
          return <div key={tx.id} className="flex items-center gap-3 px-3.5 py-3"><div className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 ${tx.type==="income"?"bg-emerald-50 text-emerald-700":tx.type==="expense"?"bg-rose-50 text-rose-600":"bg-sky-50 text-sky-700"}`}>{tx.type==="income"?<ArrowDownLeft size={18}/>:tx.type==="expense"?<ArrowUpRight size={18}/>:<ArrowLeftRight size={18}/>}</div><div className="min-w-0 flex-1"><p className="text-sm font-bold text-slate-800 truncate">{label}</p><p className="text-[10px] text-slate-400 truncate">{tx.type==="income"?"Income":tx.type==="expense"?"Expense":"Transfer"}{tx.category?` · ${tx.category}`:""} · {tx.date||""} · {tx.type==="expense"?tx.from_account_name:tx.to_account_name}</p></div><span className={`text-sm font-extrabold tabular-nums shrink-0 ${positive?"text-emerald-700":"text-rose-600"}`}>{sign}{money(tx.amount)}</span></div>;
        })}</div>}
      </section>

      <ReconcileSaleDialog open={showReconcile} onOpenChange={setShowReconcile} accounts={accounts} onSaved={refresh} />
      <AccountManageDialog open={showManage} onOpenChange={setShowManage} accounts={accounts} onChanged={refresh} />
      <HawalaDialog open={showHawala} onOpenChange={setShowHawala} accounts={accounts} onSaved={refresh} />
    </div>
  );
}
