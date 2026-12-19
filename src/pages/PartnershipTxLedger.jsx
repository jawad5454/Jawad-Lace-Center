import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronLeft, Plus, Trash2, Loader2, Check, Filter } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import BottomSheetSelect from "@/components/ui/BottomSheetSelect";
import { dateKey, todayKey, fmtNum } from "@/lib/partnershipCalc";

const TX_TYPES = [
  { value: "sale", label: "Sale (فروخت)", sign: "+", bar: "bg-emerald-500", amt: "text-emerald-600", chip: "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400" },
  { value: "cost_of_goods", label: "Cost of Goods (خرید)", sign: "−", bar: "bg-red-500", amt: "text-red-500", chip: "border-red-500 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400" },
  { value: "operating_expense", label: "Operating Expense (خرچ)", sign: "−", bar: "bg-red-500", amt: "text-red-500", chip: "border-red-500 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400" },
  { value: "investment", label: "Investment (سرمایہ)", sign: "+", bar: "bg-blue-500", amt: "text-blue-600", chip: "border-blue-500 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400" },
  { value: "withdrawal", label: "Withdrawal (نکلواہی)", sign: "−", bar: "bg-purple-500", amt: "text-purple-600", chip: "border-purple-500 bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400" },
  { value: "transfer_in", label: "Transfer In", sign: "+", bar: "bg-blue-500", amt: "text-blue-600", chip: "border-blue-500 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400" },
  { value: "transfer_out", label: "Transfer Out", sign: "−", bar: "bg-purple-500", amt: "text-purple-600", chip: "border-purple-500 bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400" },
  { value: "personal_expense", label: "Personal Expense (ذاتی)", sign: "−", bar: "bg-gray-400", amt: "text-gray-500", chip: "border-gray-400 bg-gray-50 dark:bg-gray-950/30 text-gray-600 dark:text-gray-400" },
];

export default function PartnershipTxLedger() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [txs, setTxs] = useState([]);
  const [partners, setPartners] = useState([]);
  const [terms, setTerms] = useState(null);
  const [business, setBusiness] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [filter, setFilter] = useState("all");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ type: "sale", amount: 0, date: todayKey(), category: "", note: "", partner_id: "" });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const biz = await base44.entities.PartnershipBusiness.get(id);
        if (!alive) return;
        setBusiness(biz);
        const [ts, ps, tm] = await Promise.all([
          base44.entities.PartnershipTx.filter({ business_id: id }, { sort: "-date", limit: 300 }),
          base44.entities.PartnerMembership.filter({ business_id: id }, { sort: "sort_order", limit: 50 }),
          base44.entities.PartnershipTerms.filter({ business_id: id, is_adopted: true }, { sort: "-effective_date", limit: 1 }),
        ]);
        if (!alive) return;
        setTxs(ts.items || []);
        setPartners(ps.items || []);
        setTerms((tm.items || [])[0] || null);
      } catch (e) {}
      if (alive) setLoading(false);
    })();
    const unsub = base44.entities.PartnershipTx.subscribe((ev) => {
      if (ev.data?.business_id !== id) return;
      if (ev.type === "create") setTxs((p) => [ev.data, ...p]);
      else if (ev.type === "update") setTxs((p) => p.map((t) => t.id === ev.data.id ? { ...t, ...ev.data } : t));
      else if (ev.type === "delete") setTxs((p) => p.filter((t) => t.id !== ev.data.id));
    });
    return () => { alive = false; unsub(); };
  }, [id]);

  const needsPartner = ["investment", "withdrawal", "personal_expense"].includes(form.type);

  const handleSave = async () => {
    if (!form.amount || Number(form.amount) <= 0) { toast({ title: "Enter amount", variant: "destructive" }); return; }
    if (needsPartner && !form.partner_id) { toast({ title: "Select partner for this type", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const partner = partners.find((p) => p.id === form.partner_id);
      const members = business.members || [];
      const data = {
        business_id: id,
        business_members: members,
        type: form.type,
        category: form.category || "",
        note: form.note || "",
        amount: Number(form.amount) || 0,
        date: form.date,
        partner_id: form.partner_id || "",
        partner_user_id: partner?.user_id || "",
        is_finalized: false,
      };
      await base44.entities.PartnershipTx.create(data);
      // update partner capital for investment/withdrawal
      if ((form.type === "investment" || form.type === "withdrawal") && partner) {
        const delta = form.type === "investment" ? Number(form.amount) : -Number(form.amount);
        await base44.entities.PartnerMembership.update(partner.id, { current_capital: (partner.current_capital || 0) + delta });
      }
      toast({ title: "Transaction saved", duration: 1500 });
      setForm({ type: "sale", amount: 0, date: todayKey(), category: "", note: "", partner_id: "" });
      setShowAdd(false);
    } catch (e) {
      toast({ title: "Save failed", description: String(e.message || e), variant: "destructive" });
    }
    setSaving(false);
  };

  const filtered = filter === "all" ? txs : txs.filter((t) => t.type === filter);
  const typeMeta = Object.fromEntries(TX_TYPES.map((t) => [t.value, t]));

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="w-7 h-7 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin" /></div>;

  return (
    <div className="max-w-3xl mx-auto pb-6">
      <div className="flex items-center gap-2 mb-3">
        <Link to={`/partnership/${id}`} className="p-2 rounded-lg bg-card border border-border text-foreground"><ChevronLeft size={18} /></Link>
        <h1 className="text-lg font-bold font-heading text-foreground">Transactions</h1>
        <button onClick={() => setShowAdd(true)} className="ml-auto flex items-center gap-1 bg-primary text-primary-foreground px-3 py-1.5 rounded-lg text-xs font-medium"><Plus size={14} /> Add</button>
      </div>

      {/* Filter chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-2 no-scrollbar mb-3">
        <button onClick={() => setFilter("all")} className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium ${filter === "all" ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground"}`}>All ({txs.length})</button>
        {TX_TYPES.map((t) => {
          const c = txs.filter((x) => x.type === t.value).length;
          if (!c) return null;
          return <button key={t.value} onClick={() => setFilter(t.value)} className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium ${filter === t.value ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground"}`}>{t.label} ({c})</button>;
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <p className="text-sm text-muted-foreground">No transactions.</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {filtered.map((t) => {
            const meta = typeMeta[t.type] || {};
            const partner = partners.find((p) => p.id === t.partner_id);
            return (
              <div key={t.id} className="rounded-xl border border-border bg-card p-3 flex items-center gap-3">
                <div className={`w-1.5 h-10 rounded-full ${meta.bar}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{t.category || t.note || meta.label}</p>
                  <p className="text-[10px] text-muted-foreground">{dateKey(t.date)} · {meta.label}{partner ? ` · ${partner.partner_name}` : ""}{t.is_finalized ? " · ✓ finalized" : ""}</p>
                </div>
                <p className={`text-sm font-bold tabular-nums ${meta.amt}`}>{meta.sign}{fmtNum(t.amount)}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Add sheet */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" onClick={() => setShowAdd(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="relative w-full sm:max-w-md bg-card rounded-t-3xl sm:rounded-3xl border border-border p-5 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 bg-border rounded-full mx-auto mb-4 sm:hidden" />
            <h3 className="font-heading font-semibold text-foreground mb-4">Add Transaction</h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1.5">
                {TX_TYPES.map((t) => (
                  <button key={t.value} onClick={() => setForm({ ...form, type: t.value, partner_id: needsPartner && t.value !== form.type ? "" : form.partner_id })}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-medium text-left ${form.type === t.value ? t.chip : "border-border bg-background text-muted-foreground"}`}>
                    {t.label}
                  </button>
                ))}
              </div>
              {needsPartner && (
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Partner</label>
                  <BottomSheetSelect
                    value={form.partner_id}
                    onChange={(v) => setForm({ ...form, partner_id: v })}
                    label="Partner"
                    placeholder="Select partner…"
                    options={partners.map((p) => ({ value: p.id, label: p.partner_name }))}
                    className="mt-1"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Amount (Rs)</label>
                  <input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) || 0 })}
                    className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Date</label>
                  <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Category</label>
                <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Lace sales, Rent"
                  className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Note (details)</label>
                <textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} rows={2}
                  className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
              {terms?.requires_approval_for_large_withdrawal && form.type === "withdrawal" && Number(form.amount) > (terms.large_withdrawal_threshold || 0) && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-3 py-2">
                  ⚠ This withdrawal exceeds the threshold ({fmtNum(terms.large_withdrawal_threshold)}). {terms.large_withdrawal_notice_days}-day notice required per adopted terms.
                </p>
              )}
              <div className="flex gap-2 pt-1">
                <button onClick={() => setShowAdd(false)} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground">Cancel</button>
                <button onClick={handleSave} disabled={saving} className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-1.5">
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Save
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}