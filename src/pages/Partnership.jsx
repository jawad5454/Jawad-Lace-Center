import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Briefcase, Plus, Users, TrendingUp, TrendingDown, Calendar,
  Wallet, FileSpreadsheet, Settings2, ArrowRight, Sparkles, ShieldCheck, Info, Loader2,
} from "lucide-react";
import BackButton from "@/components/BackButton";
import { base44 } from "@/api/base44Client";
import { aggregateTx, todayKey, monthStartKey, fmtNum } from "@/lib/partnershipCalc";

export default function Partnership() {
  const [businesses, setBusinesses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await base44.entities.PartnershipBusiness.list({ sort: "-created_date", limit: 50 });
        const items = res.items || [];
        // enrich with partner counts + today P/L via lightweight fetches
        const enriched = await Promise.all(items.map(async (b) => {
          try {
            const [ps, ts] = await Promise.all([
              base44.entities.PartnerMembership.filter({ business_id: b.id }, { limit: 50 }),
              base44.entities.PartnershipTx.filter({ business_id: b.id }, { sort: "-date", limit: 200 }),
            ]);
            const today = todayKey();
            const mStart = monthStartKey(today);
            const daily = aggregateTx(ts.items || [], today, today);
            return { ...b, partnerCount: (ps.items || []).length, todayPL: daily.net_profit };
          } catch { return { ...b, partnerCount: 0, todayPL: 0 }; }
        }));
        if (alive) setBusinesses(enriched);
      } catch (e) {}
      if (alive) setLoading(false);
    })();
    const unsub = base44.entities.PartnershipBusiness.subscribe((ev) => {
      setBusinesses((prev) => {
        if (ev.type === "create") return [ev.data, ...prev];
        if (ev.type === "update") return prev.map((b) => b.id === ev.data.id ? { ...b, ...ev.data } : b);
        if (ev.type === "delete") return prev.filter((b) => b.id !== ev.data.id);
        return prev;
      });
    });
    return () => { alive = false; unsub(); };
  }, []);

  const totalValue = businesses.reduce((s, b) => s + (Number(b.total_capital) || 0), 0);
  const totalPartners = businesses.reduce((s, b) => s + (b.partnerCount || 0), 0);
  const monthPL = businesses.reduce((s, b) => s + (b.todayPL || 0), 0);

  return (
    <div className="max-w-3xl mx-auto pb-4">
      <div className="flex items-center gap-2 mb-1">
        <BackButton className="p-2 rounded-lg bg-card border border-border text-foreground shrink-0" />
        <h1 className="text-xl font-bold font-heading text-foreground">Partnership · شراکت</h1>
      </div>
      <p className="text-xs text-muted-foreground mb-4 px-1">
        Islamic partnership (Musharakah) accounts — Din-e-Islam ke mutabiq. Final rules kisi qualified mufti/accountant se tasdeeq karein.
      </p>

      {/* Sharia notice */}
      <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900/50 px-4 py-3 flex gap-2.5">
        <Info size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <p className="text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
          Ye system calculations aur comparisons mein madad karta hai. Sharia compliance, contract wording aur final profit/loss rules
          kisi qualified Islamic finance scholar aur accountant se review karwa kar hi adopt karein — khaas taur par jab orphans partners hon.
        </p>
      </div>

      {/* Portfolio summary */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-primary/80 p-5 text-primary-foreground shadow-premium mb-4"
      >
        <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/10 blur-xl" />
        <div className="absolute -left-4 -bottom-8 w-24 h-24 rounded-full bg-white/10 blur-xl" />
        <div className="relative">
          <p className="text-[11px] uppercase tracking-[0.18em] text-primary-foreground/70 font-medium">Total Portfolio Value</p>
          <p className="font-display text-3xl font-bold mt-1 tabular-nums">
            Rs {totalValue.toLocaleString()}
          </p>
          <div className="flex items-center gap-4 mt-4 text-xs">
            <div className="flex items-center gap-1.5">
              <Briefcase size={14} className="opacity-80" />
              <span>{businesses.length} business</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Users size={14} className="opacity-80" />
              <span>{totalPartners} partners</span>
            </div>
            <div className="flex items-center gap-1.5">
              {monthPL >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              <span className="tabular-nums">Today: Rs {monthPL.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Quick actions */}
      <div className="grid grid-cols-3 gap-2 mb-5">
        <Link to="/partnership/import" className="group rounded-2xl border border-border bg-card p-3 flex flex-col items-center gap-1.5 hover:border-primary/40 hover:shadow-soft transition-all press">
          <div className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center text-accent-foreground">
            <FileSpreadsheet size={17} />
          </div>
          <span className="text-[11px] font-medium text-foreground text-center leading-tight">Import History</span>
        </Link>
        <Link to="/partnership/terms" className="group rounded-2xl border border-border bg-card p-3 flex flex-col items-center gap-1.5 hover:border-primary/40 hover:shadow-soft transition-all press">
          <div className="w-9 h-9 rounded-xl bg-accent flex items-center justify-center text-accent-foreground">
            <Settings2 size={17} />
          </div>
          <span className="text-[11px] font-medium text-foreground text-center leading-tight">Terms & Rules</span>
        </Link>
        <Link to="/partnership/new" className="group rounded-2xl border-2 border-dashed border-primary/30 bg-primary/5 p-3 flex flex-col items-center gap-1.5 hover:border-primary hover:bg-primary/10 transition-all press">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-primary-foreground">
            <Plus size={17} />
          </div>
          <span className="text-[11px] font-medium text-primary text-center leading-tight">New Business</span>
        </Link>
      </div>

      {/* Businesses list */}
      <div className="flex items-center justify-between mb-2 px-1">
        <h2 className="text-sm font-semibold text-foreground">My Businesses · میرے کاروبار</h2>
        <span className="text-[11px] text-muted-foreground">{businesses.length} total</span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="w-7 h-7 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin" /></div>
      ) : businesses.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-border bg-card p-10 text-center">
          <Briefcase size={36} className="text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground mb-1">No businesses yet</p>
          <p className="text-xs text-muted-foreground mb-4">Apna pehla partnership business setup karein.</p>
          <Link to="/partnership/new" className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-sm font-medium"><Plus size={15} /> Create first business</Link>
        </div>
      ) : (
      <div className="space-y-3">
        {businesses.map((b, i) => (
          <motion.div
            key={b.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: i * 0.05 }}
          >
            <Link
              to={`/partnership/${b.id}`}
              className="block rounded-2xl border border-border bg-card p-4 hover:shadow-premium hover:border-primary/30 transition-all press"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-primary/15 to-primary/5 flex items-center justify-center shrink-0">
                    <Briefcase size={20} className="text-primary" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-heading font-semibold text-foreground truncate">{b.name}</h3>
                    {b.name_urdu && <p className="text-[11px] text-muted-foreground mt-0.5" dir="rtl">{b.name_urdu}</p>}
                    <div className="flex items-center gap-2 mt-2 text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar size={11} /> {b.start_date}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users size={11} /> {b.partnerCount || 0}
                      </span>
                    </div>
                  </div>
                </div>
                <ArrowRight size={16} className="text-muted-foreground shrink-0 mt-1" />
              </div>

              <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Capital</p>
                  <p className="font-display text-lg font-bold tabular-nums text-foreground">
                    Rs {fmtNum(b.total_capital || 0)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Today P/L</p>
                  <p className={`font-bold tabular-nums text-sm ${b.todayPL > 0 ? "text-emerald-600" : b.todayPL < 0 ? "text-red-500" : "text-muted-foreground"}`}>
                    {b.todayPL > 0 ? "+" : ""}Rs {fmtNum(b.todayPL)}
                  </p>
                </div>
                {!b.is_setup_complete && (
                  <span className="flex items-center gap-1 text-[10px] font-medium text-amber-600 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400 px-2 py-1 rounded-full">
                    <Sparkles size={10} /> Setup pending
                  </span>
                )}
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
      )}

      {/* Islamic principles footer */}
      <div className="mt-6 rounded-2xl border border-border bg-muted/40 p-4">
        <div className="flex items-center gap-2 mb-2">
          <ShieldCheck size={15} className="text-emerald-600" />
          <h3 className="text-xs font-semibold text-foreground">Islamic Partnership Principles</h3>
        </div>
        <ul className="text-[11px] text-muted-foreground space-y-1.5 leading-relaxed">
          <li>• <span className="font-medium text-foreground">Musharakah</span> — sab partners capital lagayen, munafa aur nuqsan share karein.</li>
          <li>• Nuqsan capital ke mutabiq, munafa agreed ratio mein (subject to scholar review).</li>
          <li>• Orphans ka hisab alag taur parprotected — transparency aur hifazat ke sath.</li>
          <li>• Bade withdrawals par approval/notice system taake karobar mutasir na ho.</li>
        </ul>
      </div>
    </div>
  );
}