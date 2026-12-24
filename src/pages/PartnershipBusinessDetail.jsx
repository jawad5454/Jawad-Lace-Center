import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Users, Wallet, TrendingUp, TrendingDown, Briefcase, Plus, ArrowRight,
  Settings2, Share2, FileText, ChevronLeft, Loader2, Calendar, Scale, ShieldAlert,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { computeShares, computeNetAssets, aggregateTx, distributePL, todayKey, monthStartKey, fmtNum, dateKey } from "@/lib/partnershipCalc";

export default function PartnershipBusinessDetail() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [business, setBusiness] = useState(null);
  const [partners, setPartners] = useState([]);
  const [valuations, setValuations] = useState([]);
  const [txs, setTxs] = useState([]);
  const [terms, setTerms] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const biz = await base44.entities.PartnershipBusiness.get(id);
        if (!alive) return;
        setBusiness(biz);
        const [ps, vs, ts, tm] = await Promise.all([
          base44.entities.PartnerMembership.filter({ business_id: id }, { sort: "sort_order", limit: 50 }),
          base44.entities.ValuationItem.filter({ business_id: id }, { sort: "sort_order", limit: 100 }),
          base44.entities.PartnershipTx.filter({ business_id: id }, { sort: "-date", limit: 500 }),
          base44.entities.PartnershipTerms.filter({ business_id: id, is_adopted: true }, { sort: "-effective_date", limit: 1 }),
        ]);
        if (!alive) return;
        setPartners(ps.items || []);
        setValuations(vs.items || []);
        setTxs(ts.items || []);
        setTerms((tm.items || [])[0] || null);
      } catch (e) {
      }
      if (alive) setLoading(false);
    })();
    const unsub = base44.entities.PartnershipTx.subscribe((ev) => {
      if (ev.type === "create") setTxs((p) => [ev.data, ...p]);
      else if (ev.type === "update") setTxs((p) => p.map((t) => t.id === ev.data.id ? { ...t, ...ev.data } : t));
      else if (ev.type === "delete") setTxs((p) => p.filter((t) => t.id !== ev.data.id));
    });
    return () => { alive = false; unsub(); };
  }, [id]);

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="w-7 h-7 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  if (!business) return <div className="text-center py-20"><p className="text-muted-foreground">Business not found.</p><Link to="/partnership" className="text-primary text-sm">← Back</Link></div>;

  const netAssets = computeNetAssets(valuations);
  const partnersWithShares = computeShares(partners);
  const today = todayKey();
  const mStart = monthStartKey(today);
  const daily = aggregateTx(txs, today, today);
  const monthly = aggregateTx(txs, mStart, today);
  const dailyShares = distributePL(daily.net_profit, partners, terms);
  const monthlyShares = distributePL(monthly.net_profit, partners, terms);

  const recentTxs = txs.slice(0, 8);
  const typeColor = {
    sale: "text-emerald-600", cost_of_goods: "text-red-500", operating_expense: "text-red-500",
    investment: "text-blue-600", withdrawal: "text-purple-600", transfer_in: "text-blue-600", transfer_out: "text-purple-600", personal_expense: "text-gray-500",
  };
  const typeSign = {
    sale: "+", cost_of_goods: "−", operating_expense: "−", investment: "+", withdrawal: "−", transfer_in: "+", transfer_out: "−", personal_expense: "−",
  };

  return (
    <div className="max-w-3xl mx-auto pb-6">
      <div className="flex items-center gap-2 mb-1">
        <Link to="/partnership" className="p-2 rounded-lg bg-card border border-border text-foreground"><ChevronLeft size={18} /></Link>
        <div className="min-w-0">
          <h1 className="text-xl font-bold font-heading text-foreground truncate">{business.name}</h1>
          <p className="text-[11px] text-muted-foreground">Since {business.start_date} · {business.currency} · {business.status}</p>
        </div>
      </div>

      {/* Capital summary */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-primary/80 p-5 text-primary-foreground shadow-premium mb-4 mt-3">
        <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/10 blur-xl" />
        <div className="relative">
          <p className="text-[11px] uppercase tracking-[0.18em] text-primary-foreground/70 font-medium">Total Capital</p>
          <p className="font-display text-3xl font-bold mt-0.5 tabular-nums">{fmtNum(business.total_capital || partners.reduce((s, p) => s + (p.current_capital || 0), 0))}</p>
          <div className="grid grid-cols-3 gap-2 mt-4 text-xs">
            <div><p className="text-primary-foreground/60 text-[10px]">Net Assets</p><p className="font-semibold tabular-nums">{fmtNum(netAssets.net)}</p></div>
            <div><p className="text-primary-foreground/60 text-[10px]">Partners</p><p className="font-semibold">{partners.length}</p></div>
            <div><p className="text-primary-foreground/60 text-[10px]">Method</p><p className="font-semibold capitalize">{terms?.profit_method?.replace("_", " ") || "—"}</p></div>
          </div>
        </div>
      </motion.div>

      {/* P/L comparison: daily vs monthly */}
      <div className="grid grid-cols-2 gap-2 mb-4">
        <div className="rounded-2xl border border-border bg-card p-3">
          <div className="flex items-center gap-1.5 mb-1"><Calendar size={12} className="text-muted-foreground" /><span className="text-[10px] uppercase font-medium text-muted-foreground">Today (provisional)</span></div>
          <p className={`font-display text-xl font-bold tabular-nums ${daily.net_profit > 0 ? "text-emerald-600" : daily.net_profit < 0 ? "text-red-500" : "text-muted-foreground"}`}>{daily.net_profit > 0 ? "+" : ""}{fmtNum(daily.net_profit)}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">Sales {fmtNum(daily.total_sales)} · Cost {fmtNum(daily.total_cost + daily.operating_expenses)}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-3">
          <div className="flex items-center gap-1.5 mb-1"><Calendar size={12} className="text-muted-foreground" /><span className="text-[10px] uppercase font-medium text-muted-foreground">Month (provisional)</span></div>
          <p className={`font-display text-xl font-bold tabular-nums ${monthly.net_profit > 0 ? "text-emerald-600" : monthly.net_profit < 0 ? "text-red-500" : "text-muted-foreground"}`}>{monthly.net_profit > 0 ? "+" : ""}{fmtNum(monthly.net_profit)}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">Sales {fmtNum(monthly.total_sales)} · {monthly.txCount} tx</p>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-2 mb-4">
        <Link to={`/partnership/${id}/tx`} className="flex items-center gap-2 rounded-xl border border-border bg-card p-3 hover:border-primary/40 transition-all press">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary"><Plus size={16} /></div>
          <span className="text-xs font-medium text-foreground">Add Transaction</span>
        </Link>
        <Link to={`/partnership/${id}/profit`} className="flex items-center gap-2 rounded-xl border border-border bg-card p-3 hover:border-primary/40 transition-all press">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary"><Scale size={16} /></div>
          <span className="text-xs font-medium text-foreground">P/L Compare & Finalize</span>
        </Link>
        <Link to={`/partnership/${id}/terms`} className="flex items-center gap-2 rounded-xl border border-border bg-card p-3 hover:border-primary/40 transition-all press">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary"><Settings2 size={16} /></div>
          <span className="text-xs font-medium text-foreground">Terms & Rules</span>
        </Link>
        <Link to={`/partnership/${id}/access`} className="flex items-center gap-2 rounded-xl border border-border bg-card p-3 hover:border-primary/40 transition-all press">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary"><Share2 size={16} /></div>
          <span className="text-xs font-medium text-foreground">Partner Access</span>
        </Link>
      </div>

      {/* Partners with shares */}
      <div className="flex items-center justify-between mb-2 px-1">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5"><Users size={14} /> Partners</h2>
        <Link to={`/partnership/${id}/access`} className="text-[11px] text-primary">Manage →</Link>
      </div>
      <div className="space-y-2 mb-5">
        {partnersWithShares.map((p) => {
          const todayShare = dailyShares[p.id]?.share_amount || 0;
          return (
            <div key={p.id} className="rounded-2xl border border-border bg-card p-3 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold ${p.partner_type === "orphan" ? "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400" : p.partner_type === "owner" ? "bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400" : "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400"}`}>
                {p.partner_name?.[0] || "?"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{p.partner_name}</p>
                <p className="text-[11px] text-muted-foreground capitalize">{p.partner_type} · {fmtNum(p.current_capital)}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-primary tabular-nums">{p.share_pct.toFixed(2)}%</p>
                <p className={`text-[11px] tabular-nums ${todayShare > 0 ? "text-emerald-600" : todayShare < 0 ? "text-red-500" : "text-muted-foreground"}`}>{todayShare > 0 ? "+" : ""}{fmtNum(todayShare)}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent transactions */}
      <div className="flex items-center justify-between mb-2 px-1">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5"><FileText size={14} /> Recent Activity</h2>
        <Link to={`/partnership/${id}/tx`} className="text-[11px] text-primary">All →</Link>
      </div>
      {recentTxs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <p className="text-sm text-muted-foreground">No transactions yet.</p>
          <Link to={`/partnership/${id}/tx`} className="text-xs text-primary mt-1 inline-block">Add first transaction →</Link>
        </div>
      ) : (
        <div className="space-y-1.5">
          {recentTxs.map((t) => (
            <div key={t.id} className="rounded-xl border border-border bg-card p-2.5 flex items-center gap-2.5">
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground truncate">{t.category || t.note || t.type.replace("_", " ")}</p>
                <p className="text-[10px] text-muted-foreground">{dateKey(t.date)} · <span className="capitalize">{t.type.replace("_", " ")}</span></p>
              </div>
              <p className={`text-sm font-semibold tabular-nums ${typeColor[t.type] || "text-foreground"}`}>{typeSign[t.type] || ""}{fmtNum(t.amount)}</p>
            </div>
          ))}
        </div>
      )}

      {/* Sharia reminder */}
      <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900/50 px-4 py-2.5 flex gap-2">
        <ShieldAlert size={14} className="text-amber-600 shrink-0 mt-0.5" />
        <p className="text-[11px] text-amber-700 dark:text-amber-300">Final Sharia validity aur profit-sharing contract kisi qualified scholar/accountant se review karwa kar hi adopt karein.</p>
      </div>
    </div>
  );
}