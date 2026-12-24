import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronLeft, Loader2, Lock, Check, Calendar, TrendingUp, TrendingDown, Info } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { computeShares, aggregateTx, distributePL, todayKey, monthStartKey, dateKey, fmtNum, periodLabel } from "@/lib/partnershipCalc";

export default function PartnershipProfitCompare() {
  const { id } = useParams();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [business, setBusiness] = useState(null);
  const [partners, setPartners] = useState([]);
  const [txs, setTxs] = useState([]);
  const [terms, setTerms] = useState(null);
  const [periods, setPeriods] = useState([]);
  const [view, setView] = useState("daily");
  const [selectedDate, setSelectedDate] = useState(todayKey());
  const [selectedMonth, setSelectedMonth] = useState(monthStartKey());
  const [finalizing, setFinalizing] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const biz = await base44.entities.PartnershipBusiness.get(id);
        if (!alive) return;
        setBusiness(biz);
        const [ps, ts, tm, pp] = await Promise.all([
          base44.entities.PartnerMembership.filter({ business_id: id }, { sort: "sort_order", limit: 50 }),
          base44.entities.PartnershipTx.filter({ business_id: id }, { sort: "-date", limit: 1000 }),
          base44.entities.PartnershipTerms.filter({ business_id: id, is_adopted: true }, { sort: "-effective_date", limit: 1 }),
          base44.entities.ProfitPeriod.filter({ business_id: id }, { sort: "-period_date", limit: 50 }),
        ]);
        if (!alive) return;
        setPartners(ps.items || []);
        setTxs(ts.items || []);
        setTerms((tm.items || [])[0] || null);
        setPeriods(pp.items || []);
      } catch (e) {}
      if (alive) setLoading(false);
    })();
    return () => { alive = false; };
  }, [id]);

  const isDaily = view === "daily";
  const startDate = isDaily ? selectedDate : selectedMonth;
  const endDate = isDaily ? selectedDate : (selectedMonth ? monthEndKey(selectedMonth) : todayKey());
  const agg = aggregateTx(txs, startDate, endDate);
  const shares = distributePL(agg.net_profit, partners, terms);
  const existingPeriod = periods.find((p) => p.period_date === startDate && p.period_type === view);

  const finalize = async () => {
    if (existingPeriod?.status === "finalized") return;
    setFinalizing(true);
    try {
      const partner_shares = {};
      Object.entries(shares).forEach(([pid, s]) => { partner_shares[pid] = { share_amount: s.share_amount, share_pct: s.share_pct, capital: s.capital }; });
      const calc_basis = `${terms?.profit_method || "capital_ratio"} | ${agg.total_sales} - ${agg.total_cost} - ${agg.operating_expenses} = ${agg.net_profit}`;
      const missing = [];
      if (agg.total_sales === 0) missing.push("No sales recorded for this period");
      if (agg.total_cost === 0 && agg.total_sales > 0) missing.push("Cost of goods not recorded — profit may be overstated");
      if (partners.length === 0) missing.push("No partners configured");
      if (existingPeriod?.id) {
        await base44.entities.ProfitPeriod.update(existingPeriod.id, {
          status: "finalized", total_sales: agg.total_sales, total_cost: agg.total_cost, operating_expenses: agg.operating_expenses,
          net_profit: agg.net_profit, partner_shares, calc_basis, missing_data: missing.join("; "), finalized_date: new Date().toISOString(),
        });
      } else {
        await base44.entities.ProfitPeriod.create({
          business_id: id, business_members: business.members || [], period_type: view, period_date: startDate,
          start_date: startDate, end_date: endDate, status: "finalized",
          total_sales: agg.total_sales, total_cost: agg.total_cost, operating_expenses: agg.operating_expenses,
          net_profit: agg.net_profit, partner_shares, calc_basis, missing_data: missing.join("; "), finalized_date: new Date().toISOString(),
        });
      }
      // mark txs finalized
      const inRangeIds = txs.filter((t) => { const k = dateKey(t.date); return k >= startDate && k <= endDate; }).map((t) => t.id);
      if (inRangeIds.length) await base44.entities.PartnershipTx.bulkUpdate(inRangeIds.map((tid) => ({ id: tid, is_finalized: true }))).catch(() => {});
      toast({ title: "Period finalized", duration: 1500 });
      setPeriods((prev) => {
        const idx = prev.findIndex((p) => p.period_date === startDate && p.period_type === view);
        const finalized = { ...(existingPeriod || {}), period_date: startDate, period_type: view, status: "finalized", net_profit: agg.net_profit, partner_shares, total_sales: agg.total_sales, total_cost: agg.total_cost, operating_expenses: agg.operating_expenses };
        if (idx >= 0) return prev.map((p, i) => i === idx ? { ...p, ...finalized } : p);
        return [finalized, ...prev];
      });
    } catch (e) {
      toast({ title: "Finalize failed", description: String(e.message || e), variant: "destructive" });
    }
    setFinalizing(false);
  };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="w-7 h-7 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin" /></div>;

  const partnersWithShares = computeShares(partners);
  const isFinalized = existingPeriod?.status === "finalized";

  return (
    <div className="max-w-2xl mx-auto pb-6">
      <div className="flex items-center gap-2 mb-4">
        <Link to={`/partnership/${id}`} className="p-2 rounded-lg bg-card border border-border text-foreground"><ChevronLeft size={18} /></Link>
        <h1 className="text-lg font-bold font-heading text-foreground">P/L Compare & Finalize</h1>
      </div>

      {/* View toggle */}
      <div className="flex gap-1.5 mb-4">
        <button onClick={() => setView("daily")} className={`flex-1 py-2 rounded-xl text-sm font-medium ${view === "daily" ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground"}`}>Daily (provisional)</button>
        <button onClick={() => setView("monthly")} className={`flex-1 py-2 rounded-xl text-sm font-medium ${view === "monthly" ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground"}`}>Monthly (finalize)</button>
      </div>

      {/* Date selector */}
      <div className="mb-4">
        {isDaily ? (
          <input type="date" value={selectedDate} max={todayKey()} onChange={(e) => setSelectedDate(e.target.value)} className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
        ) : (
          <input type="month" value={selectedMonth.slice(0, 7)} onChange={(e) => setSelectedMonth(e.target.value + "-01")} className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
        )}
      </div>

      {/* Status badge */}
      <div className={`flex items-center gap-2 rounded-xl px-3 py-2 mb-3 text-xs font-medium ${isFinalized ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400" : "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400"}`}>
        {isFinalized ? <><Check size={14} /> Finalized period</> : <><Info size={14} /> Provisional estimate — finalize after review</>}
        <span className="ml-auto text-[10px] opacity-70">{periodLabel(startDate, endDate)}</span>
      </div>

      {/* Scholar verification disclaimer */}
      <div className="flex items-start gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 px-3 py-2.5 mb-3">
        <Info size={14} className="text-amber-600 mt-0.5 shrink-0" />
        <p className="text-[11px] text-amber-700 dark:text-amber-400 leading-relaxed">
          These calculations are system-generated estimates. Profit-sharing must be verified by a qualified Islamic finance scholar before distribution.
        </p>
      </div>

      {/* P/L breakdown */}
      <div className="rounded-2xl border border-border bg-card p-4 mb-3">
        <div className="space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Total Sales</span><span className="font-semibold tabular-nums text-emerald-600">{fmtNum(agg.total_sales)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Cost of Goods</span><span className="font-semibold tabular-nums text-red-500">−{fmtNum(agg.total_cost)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Operating Expenses</span><span className="font-semibold tabular-nums text-red-500">−{fmtNum(agg.operating_expenses)}</span></div>
          <div className="border-t border-border pt-2 flex justify-between items-center">
            <span className="font-bold text-foreground">Net Profit / Loss</span>
            <span className={`font-display text-lg font-bold tabular-nums flex items-center gap-1 ${agg.net_profit > 0 ? "text-emerald-600" : agg.net_profit < 0 ? "text-red-500" : "text-muted-foreground"}`}>
              {agg.net_profit > 0 ? <TrendingUp size={16} /> : agg.net_profit < 0 ? <TrendingDown size={16} /> : null}
              {agg.net_profit > 0 ? "+" : ""}{fmtNum(agg.net_profit)}
            </span>
          </div>
        </div>
      </div>

      {/* Partner shares */}
      <h3 className="text-sm font-semibold text-foreground mb-2 px-1">Partner shares — {terms?.profit_method?.replace("_", " ") || "capital ratio"}{agg.net_profit < 0 ? " (loss → capital ratio)" : ""}</h3>
      <div className="space-y-2 mb-4">
        {partnersWithShares.map((p) => {
          const s = shares[p.id] || {};
          return (
            <div key={p.id} className="rounded-xl border border-border bg-card p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">{p.partner_name}</p>
                  <p className="text-[10px] text-muted-foreground">Capital {fmtNum(p.current_capital)} · {p.share_pct.toFixed(2)}%</p>
                </div>
                <div className="text-right">
                  <p className={`font-bold tabular-nums text-sm ${(s.share_amount || 0) > 0 ? "text-emerald-600" : (s.share_amount || 0) < 0 ? "text-red-500" : "text-muted-foreground"}`}>
                    {(s.share_amount || 0) > 0 ? "+" : ""}{fmtNum(s.share_amount || 0)}
                  </p>
                  <p className="text-[10px] text-muted-foreground tabular-nums">{(s.share_pct || 0).toFixed(2)}% share</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Finalized periods history */}
      {periods.filter((p) => p.status === "finalized").length > 0 && (
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-foreground mb-2 px-1">Finalized periods</h3>
          <div className="space-y-1.5">
            {periods.filter((p) => p.status === "finalized").slice(0, 8).map((p) => (
              <div key={p.id} className="rounded-xl border border-border bg-card p-2.5 flex items-center justify-between text-xs">
                <span className="text-muted-foreground capitalize">{p.period_type} · {p.period_date}</span>
                <span className={`font-semibold tabular-nums ${p.net_profit > 0 ? "text-emerald-600" : "text-red-500"}`}>{p.net_profit > 0 ? "+" : ""}{fmtNum(p.net_profit)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Finalize button (monthly only) */}
      {view === "monthly" && (
        <button onClick={finalize} disabled={finalizing || isFinalized} className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-xl py-3 font-bold text-sm disabled:opacity-50">
          {finalizing ? <Loader2 size={16} className="animate-spin" /> : isFinalized ? <Check size={16} /> : <Lock size={16} />} {isFinalized ? "Finalized" : "Finalize this month"}
        </button>
      )}
      {view === "daily" && <p className="text-[11px] text-center text-muted-foreground">Daily views hamesha provisional rehte hain. Month-end par finalize karein.</p>}
    </div>
  );
}

function monthEndKey(monthStart) {
  const d = new Date(monthStart);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
}