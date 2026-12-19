import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronLeft, Loader2, Save, Scale, ShieldCheck, GitCompare } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { computeShares, fmtNum } from "@/lib/partnershipCalc";

const METHODS = [
  { value: "capital_ratio", label: "By Capital Ratio", desc: "Munafa aur nuqsan dono capital ke mutabiq. Sab se asan aur aam Islamic tariqa." },
  { value: "agreed_ratio", label: "By Agreed Ratio", desc: "Munafa pehle se tay shuda ratio mein; nuqsan capital ke mutabiq. Partners mehnat ke hisab se alag ratio rakh sakte hain." },
  { value: "hybrid", label: "Hybrid", desc: "Munafa agreed ratio par magar capital ke darmiyan capped; nuqsan capital ke mutabiq." },
];

const SAMPLE_PROFIT = 100000;

export default function PartnershipTermsPage() {
  const { id } = useParams();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [partners, setPartners] = useState([]);
  const [terms, setTerms] = useState(null);
  const [business, setBusiness] = useState(null);
  const [saving, setSaving] = useState(false);
  const [agreedRatios, setAgreedRatios] = useState({});

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const biz = await base44.entities.PartnershipBusiness.get(id);
        if (!alive) return;
        setBusiness(biz);
        const [ps, tm] = await Promise.all([
          base44.entities.PartnerMembership.filter({ business_id: id }, { sort: "sort_order", limit: 50 }),
          base44.entities.PartnershipTerms.filter({ business_id: id, is_adopted: true }, { sort: "-effective_date", limit: 1 }),
        ]);
        if (!alive) return;
        setPartners(ps.items || []);
        const t = (tm.items || [])[0] || { business_id: id, business_members: biz.members || [], profit_method: "capital_ratio", loss_method: "capital_ratio", profit_ratios: {}, large_withdrawal_threshold: 0, large_withdrawal_notice_days: 7, requires_approval_for_large_withdrawal: true, effective_date: biz.start_date, is_adopted: true, comparison_scenarios: [], notes: "" };
        setTerms(t);
        setAgreedRatios(t.profit_ratios || {});
      } catch (e) {}
      if (alive) setLoading(false);
    })();
    return () => { alive = false; };
  }, [id]);

  const partnersWithShares = computeShares(partners);

  const buildScenario = (method, ratios = {}) => {
    const isLoss = false;
    const absAmt = SAMPLE_PROFIT;
    let shares = {};
    if (method === "capital_ratio" || method === "hybrid") {
      const total = partnersWithShares.reduce((s, p) => s + (p.current_capital || 0), 0);
      partnersWithShares.forEach((p) => {
        const pct = total > 0 ? ((p.current_capital || 0) / total) * 100 : 0;
        shares[p.id] = (absAmt * pct) / 100;
      });
    } else {
      let totalR = partnersWithShares.reduce((s, p) => s + (Number(ratios[p.id]) || 0), 0);
      partnersWithShares.forEach((p) => {
        const pct = totalR > 0 ? (Number(ratios[p.id]) || 0) : 0;
        shares[p.id] = (absAmt * pct) / 100;
      });
    }
    return shares;
  };

  const update = (field, value) => setTerms((prev) => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = { ...terms, profit_ratios: agreedRatios };
      if (terms.id) await base44.entities.PartnershipTerms.update(terms.id, payload);
      else { payload.business_id = id; payload.business_members = business.members || []; await base44.entities.PartnershipTerms.create(payload); }
      toast({ title: "Terms saved", duration: 1500 });
    } catch (e) {
      toast({ title: "Save failed", description: String(e.message || e), variant: "destructive" });
    }
    setSaving(false);
  };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="w-7 h-7 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin" /></div>;

  const scenario = buildScenario(terms?.profit_method, agreedRatios);

  return (
    <div className="max-w-2xl mx-auto pb-6">
      <div className="flex items-center gap-2 mb-4">
        <Link to={`/partnership/${id}`} className="p-2 rounded-lg bg-card border border-border text-foreground"><ChevronLeft size={18} /></Link>
        <h1 className="text-lg font-bold font-heading text-foreground">Partnership Terms</h1>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900/50 px-4 py-3 mb-4 text-[11px] text-amber-700 dark:text-amber-300 flex gap-2">
        <ShieldCheck size={14} className="shrink-0 mt-0.5" />
        <span>In rules ko Din-e-Islam ke mutabiq banaya gaya hai, lekin final contract wording aur validity kisi qualified Islamic finance scholar se tasdeeq karein — khaas taur par jab orphans partners hon.</span>
      </div>

      {/* Method selection */}
      <h2 className="text-sm font-semibold text-foreground mb-2 flex items-center gap-1.5"><Scale size={14} /> Profit-sharing method</h2>
      <div className="space-y-2 mb-5">
        {METHODS.map((m) => (
          <button key={m.value} onClick={() => update("profit_method", m.value)}
            className={`w-full text-left rounded-2xl border-2 p-3 transition-all ${terms?.profit_method === m.value ? "border-primary bg-primary/5" : "border-border bg-card"}`}>
            <div className="flex items-center gap-2">
              <div className={`w-4 h-4 rounded-full border-2 ${terms?.profit_method === m.value ? "border-primary bg-primary" : "border-border"}`} />
              <span className="text-sm font-semibold text-foreground">{m.label}</span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1.5 pl-6 leading-relaxed">{m.desc}</p>
          </button>
        ))}
      </div>

      {/* Agreed ratios input */}
      {terms?.profit_method === "agreed_ratio" && (
        <div className="rounded-2xl border border-border bg-card p-4 mb-4">
          <h3 className="text-sm font-semibold text-foreground mb-2">Agreed profit % per partner</h3>
          <p className="text-[11px] text-muted-foreground mb-3">Total 100% hona chahiye. Nuqsan hamesha capital ke mutabiq.</p>
          <div className="space-y-2">
            {partnersWithShares.map((p) => (
              <div key={p.id} className="flex items-center gap-2">
                <span className="flex-1 text-sm text-foreground">{p.partner_name}</span>
                <span className="text-[11px] text-muted-foreground tabular-nums w-20 text-right">cap {p.share_pct.toFixed(1)}%</span>
                <input type="number" value={agreedRatios[p.id] || 0} onChange={(e) => setAgreedRatios((prev) => ({ ...prev, [p.id]: Number(e.target.value) || 0 }))}
                  className="w-16 text-center text-sm tabular-nums border border-input bg-background rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
            ))}
          </div>
          <p className="text-[11px] mt-2 text-muted-foreground">Total: <span className="font-bold text-foreground">{Object.values(agreedRatios).reduce((s, v) => s + v, 0).toFixed(1)}%</span></p>
        </div>
      )}

      {/* Comparison preview */}
      <div className="rounded-2xl border border-border bg-card p-4 mb-4">
        <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-1.5"><GitCompare size={14} /> Scenario comparison — sample Rs {SAMPLE_PROFIT.toLocaleString()} profit</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="border-b border-border text-muted-foreground">
              <th className="text-left py-1.5 font-medium">Partner</th>
              <th className="text-right py-1.5 font-medium">Capital %</th>
              <th className="text-right py-1.5 font-medium">Agreed %</th>
              <th className="text-right py-1.5 font-medium text-primary">Selected</th>
            </tr></thead>
            <tbody>
              {partnersWithShares.map((p) => (
                <tr key={p.id} className="border-b border-border/50">
                  <td className="py-1.5 text-foreground">{p.partner_name}</td>
                  <td className="py-1.5 text-right tabular-nums text-muted-foreground">{p.share_pct.toFixed(1)}%</td>
                  <td className="py-1.5 text-right tabular-nums text-muted-foreground">{(agreedRatios[p.id] || 0).toFixed(1)}%</td>
                  <td className="py-1.5 text-right tabular-nums font-bold text-primary">{fmtNum(scenario[p.id] || 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Large withdrawal rules */}
      <h2 className="text-sm font-semibold text-foreground mb-2">Large withdrawal controls</h2>
      <div className="rounded-2xl border border-border bg-card p-4 space-y-3 mb-4">
        <div>
          <label className="text-xs font-semibold text-muted-foreground">Large withdrawal threshold (Rs)</label>
          <p className="text-[11px] text-muted-foreground mb-1">Is se zyada withdrawal par notice/approval lagega. 0 = har withdrawal.</p>
          <input type="number" value={terms?.large_withdrawal_threshold || 0} onChange={(e) => update("large_withdrawal_threshold", Number(e.target.value) || 0)}
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary" />
        </div>
        <div>
          <label className="text-xs font-semibold text-muted-foreground">Notice days required</label>
          <input type="number" value={terms?.large_withdrawal_notice_days || 7} onChange={(e) => update("large_withdrawal_notice_days", Number(e.target.value) || 0)}
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary" />
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={!!terms?.requires_approval_for_large_withdrawal} onChange={(e) => update("requires_approval_for_large_withdrawal", e.target.checked)}
            className="w-4 h-4 accent-primary" />
          <span className="text-sm text-foreground">Owner approval required for large withdrawals</span>
        </label>
        <div>
          <label className="text-xs font-semibold text-muted-foreground">Effective date (month-start)</label>
          <input type="date" value={terms?.effective_date || ""} onChange={(e) => update("effective_date", e.target.value)}
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
        </div>
      </div>

      <button onClick={handleSave} disabled={saving} className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-xl py-3 font-bold text-sm disabled:opacity-50">
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save Terms
      </button>
    </div>
  );
}