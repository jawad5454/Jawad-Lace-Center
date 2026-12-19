import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus, Trash2, Briefcase, Users, Wallet, ChevronLeft, ChevronRight, Check, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import BottomSheetSelect from "@/components/ui/BottomSheetSelect";
import { todayKey, monthStartKey, computeShares, fmtNum } from "@/lib/partnershipCalc";

const PARTNER_TYPES = [
  { value: "owner", label: "Owner (مالک)", color: "purple" },
  { value: "family", label: "Family (خاندان)", color: "blue" },
  { value: "orphan", label: "Orphan (یتیم)", color: "green" },
  { value: "other", label: "Other (دیگر)", color: "gray" },
];

const VALUATION_CATEGORIES = [
  { value: "cash_bank", label: "Cash / Bank", type: "asset" },
  { value: "stock", label: "Stock / Inventory", type: "asset" },
  { value: "receivable", label: "Receivables (ulta)", type: "asset" },
  { value: "goodwill_customer_base", label: "Customer Base / Goodwill", type: "asset" },
  { value: "shop_advance", label: "Shop Advance / Deposit", type: "asset" },
  { value: "fixtures_setup", label: "Fixtures / Setup", type: "asset" },
  { value: "payable", label: "Payables (qarz)", type: "liability" },
  { value: "other", label: "Other", type: "asset" },
];

export default function PartnershipSetup() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [business, setBusiness] = useState({
    name: "", name_urdu: "", start_date: "2026-10-01", currency: "PKR", note: "",
  });
  const [partners, setPartners] = useState([
    { partner_name: "Jawad Ahmad", partner_type: "owner", opening_capital: 0, user_id: "" },
  ]);
  const [valuations, setValuations] = useState([
    { type: "asset", category: "cash_bank", label: "Cash / Bank", amount: 0 },
  ]);

  const totalCapital = partners.reduce((s, p) => s + (Number(p.opening_capital) || 0), 0);
  const partnersWithShares = computeShares(partners.map((p, i) => ({ ...p, id: `tmp_${i}`, current_capital: p.opening_capital })));

  const updatePartner = (i, field, value) => setPartners((prev) => prev.map((p, idx) => idx === i ? { ...p, [field]: value } : p));
  const addPartner = () => setPartners((prev) => [...prev, { partner_name: "", partner_type: "family", opening_capital: 0, user_id: "" }]);
  const removePartner = (i) => setPartners((prev) => prev.filter((_, idx) => idx !== i));

  const updateValuation = (i, field, value) => setValuations((prev) => prev.map((v, idx) => idx === i ? { ...v, [field]: value } : v));
  const addValuation = (type) => setValuations((prev) => [...prev, { type, category: type === "asset" ? "cash_bank" : "payable", label: "", amount: 0 }]);
  const removeValuation = (i) => setValuations((prev) => prev.filter((_, idx) => idx !== i));

  const assetTotal = valuations.filter((v) => v.type === "asset").reduce((s, v) => s + (Number(v.amount) || 0), 0);
  const liabTotal = valuations.filter((v) => v.type === "liability").reduce((s, v) => s + (Number(v.amount) || 0), 0);

  const steps = ["Business", "Partners", "Valuation", "Review"];

  const canNext = step === 0 ? (business.name && business.start_date) : step === 1 ? partners.every((p) => p.partner_name) : step === 2 ? valuations.every((v) => v.label) : true;

  const handleSave = async () => {
    setSaving(true);
    try {
      const biz = await base44.entities.PartnershipBusiness.create({
        ...business,
        status: "active",
        is_setup_complete: true,
        members: [],
        total_capital: totalCapital,
      });
      const bizId = biz.id;
      const memberIds = partners.map((p) => p.user_id).filter(Boolean);
      const members = [...new Set(memberIds)];
      if (members.length) await base44.entities.PartnershipBusiness.update(bizId, { members });

      await base44.entities.PartnerMembership.bulkCreate(
        partners.map((p, i) => ({
          business_id: bizId,
          business_members: members,
          partner_name: p.partner_name,
          partner_type: p.partner_type,
          opening_capital: Number(p.opening_capital) || 0,
          current_capital: Number(p.opening_capital) || 0,
          share_pct: partnersWithShares[i]?.share_pct || 0,
          user_id: p.user_id || "",
          sort_order: i,
        }))
      );
      await base44.entities.ValuationItem.bulkCreate(
        valuations.map((v, i) => ({
          business_id: bizId,
          business_members: members,
          type: v.type,
          category: v.category,
          label: v.label,
          amount: Number(v.amount) || 0,
          sort_order: i,
        }))
      );
      await base44.entities.PartnershipTerms.create({
        business_id: bizId,
        business_members: members,
        profit_method: "capital_ratio",
        loss_method: "capital_ratio",
        profit_ratios: {},
        large_withdrawal_threshold: 0,
        large_withdrawal_notice_days: 7,
        requires_approval_for_large_withdrawal: true,
        effective_date: business.start_date,
        is_adopted: true,
        comparison_scenarios: [],
        notes: "",
      });
      toast({ title: "Business created", duration: 1500 });
      navigate(`/partnership/${bizId}`);
    } catch (e) {
      toast({ title: "Save failed", description: String(e.message || e), variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <div className="max-w-2xl mx-auto pb-6">
      <div className="flex items-center gap-2 mb-4">
        <button onClick={() => navigate("/partnership")} className="p-2 rounded-lg bg-card border border-border text-foreground">
          <ChevronLeft size={18} />
        </button>
        <h1 className="text-lg font-bold font-heading text-foreground">New Business Setup</h1>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-1 mb-5">
        {steps.map((s, i) => (
          <div key={s} className="flex items-center flex-1">
            <div className={`flex items-center gap-1.5 ${i <= step ? "text-primary" : "text-muted-foreground"}`}>
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 ${i < step ? "bg-primary border-primary text-primary-foreground" : i === step ? "border-primary text-primary" : "border-border"}`}>
                {i < step ? <Check size={14} /> : i + 1}
              </div>
              <span className="text-[11px] font-medium hidden sm:block">{s}</span>
            </div>
            {i < steps.length - 1 && <div className={`flex-1 h-0.5 mx-1 ${i < step ? "bg-primary" : "bg-border"}`} />}
          </div>
        ))}
      </div>

      <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22 }}>
        {step === 0 && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Business name (English)</label>
                <input value={business.name} onChange={(e) => setBusiness({ ...business, name: e.target.value })}
                  placeholder="Jawad Lace Center" className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Business name (Urdu) — اختیاری</label>
                <input value={business.name_urdu} onChange={(e) => setBusiness({ ...business, name_urdu: e.target.value })} dir="rtl"
                  placeholder="جواد لیس سینٹر" className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Start date</label>
                  <input type="date" value={business.start_date} onChange={(e) => setBusiness({ ...business, start_date: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground">Currency</label>
                  <BottomSheetSelect
                    value={business.currency}
                    onChange={(v) => setBusiness({ ...business, currency: v })}
                    label="Currency"
                    options={[{ value: "PKR", label: "PKR (Rs)" }, { value: "USD", label: "USD ($)" }]}
                    className="mt-1"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Note — اختیاری</label>
                <textarea value={business.note} onChange={(e) => setBusiness({ ...business, note: e.target.value })} rows={2}
                  className="mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Partners ({partners.length}) · Total capital: <span className="font-bold text-foreground">{fmtNum(totalCapital)}</span></p>
              <button onClick={addPartner} className="flex items-center gap-1 text-xs font-medium text-primary bg-primary/10 px-2.5 py-1.5 rounded-lg"><Plus size={14} /> Add partner</button>
            </div>
            {partners.map((p, i) => {
              const share = partnersWithShares[i]?.share_pct || 0;
              return (
                <div key={i} className="rounded-2xl border border-border bg-card p-3 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">{i + 1}</span>
                    <input value={p.partner_name} onChange={(e) => updatePartner(i, "partner_name", e.target.value)} placeholder="Partner name"
                      className="flex-1 rounded-lg border border-input bg-background px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
                    {partners.length > 1 && <button onClick={() => removePartner(i)} className="text-red-400 hover:text-red-600 p-1"><Trash2 size={16} /></button>}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <BottomSheetSelect
                      value={p.partner_type}
                      onChange={(v) => updatePartner(i, "partner_type", v)}
                      label="Partner type"
                      options={PARTNER_TYPES.map((t) => ({ value: t.value, label: t.label }))}
                    />
                    <div className="flex items-center gap-1.5 rounded-lg border border-input bg-background px-2.5">
                      <span className="text-xs text-muted-foreground">Rs</span>
                      <input type="number" value={p.opening_capital} onChange={(e) => updatePartner(i, "opening_capital", Number(e.target.value) || 0)} placeholder="0"
                        className="flex-1 py-2 text-sm tabular-nums bg-transparent focus:outline-none" />
                    </div>
                  </div>
                  <input value={p.user_id} onChange={(e) => updatePartner(i, "user_id", e.target.value)} placeholder="Linked user id (اختیاری, for partner login)"
                    className="w-full rounded-lg border border-input bg-background px-2.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary" />
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">Share %</span>
                    <span className="font-bold text-primary tabular-nums">{share.toFixed(2)}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 p-3">
                <p className="text-[10px] uppercase text-emerald-700 dark:text-emerald-400 font-medium">Total Assets</p>
                <p className="font-display text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{fmtNum(assetTotal)}</p>
              </div>
              <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 p-3">
                <p className="text-[10px] uppercase text-red-700 dark:text-red-400 font-medium">Total Liabilities</p>
                <p className="font-display text-lg font-bold text-red-700 dark:text-red-400 tabular-nums">{fmtNum(liabTotal)}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => addValuation("asset")} className="flex-1 flex items-center justify-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 py-2 rounded-lg"><Plus size={14} /> Asset</button>
              <button onClick={() => addValuation("liability")} className="flex-1 flex items-center justify-center gap-1 text-xs font-medium text-red-700 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 py-2 rounded-lg"><Plus size={14} /> Liability</button>
            </div>
            {valuations.map((v, i) => (
              <div key={i} className="rounded-2xl border border-border bg-card p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${v.type === "asset" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400" : "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400"}`}>{v.type.toUpperCase()}</span>
                  <input value={v.label} onChange={(e) => updateValuation(i, "label", e.target.value)} placeholder="Item label (e.g. Cash in bank)"
                    className="flex-1 rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
                  <button onClick={() => removeValuation(i)} className="text-red-400 hover:text-red-600 p-1"><Trash2 size={15} /></button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <BottomSheetSelect
                    value={v.category}
                    onChange={(val) => updateValuation(i, "category", val)}
                    label="Category"
                    options={VALUATION_CATEGORIES.filter((c) => c.type === v.type).map((c) => ({ value: c.value, label: c.label }))}
                    className="py-1.5"
                  />
                  <div className="flex items-center gap-1.5 rounded-lg border border-input bg-background px-2.5">
                    <span className="text-xs text-muted-foreground">Rs</span>
                    <input type="number" value={v.amount} onChange={(e) => updateValuation(i, "amount", Number(e.target.value) || 0)}
                      className="flex-1 py-1.5 text-sm tabular-nums bg-transparent focus:outline-none" />
                  </div>
                </div>
              </div>
            ))}
            <p className="text-[11px] text-muted-foreground px-1">Net assets (assets − liabilities) = <span className="font-bold text-foreground">{fmtNum(assetTotal - liabTotal)}</span></p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 mb-3"><Briefcase size={16} className="text-primary" /><h3 className="font-heading font-semibold text-foreground">{business.name || "—"}</h3></div>
              <p className="text-xs text-muted-foreground">Start: {business.start_date} · {business.currency}</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 mb-2"><Users size={15} className="text-primary" /><h3 className="text-sm font-semibold text-foreground">Partners ({partners.length})</h3></div>
              <div className="space-y-1.5">
                {partnersWithShares.map((p, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="text-foreground font-medium">{p.partner_name} <span className="text-muted-foreground">· {p.partner_type}</span></span>
                    <span className="tabular-nums">{fmtNum(p.opening_capital)} · <span className="text-primary font-bold">{p.share_pct.toFixed(2)}%</span></span>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 mb-2"><Wallet size={15} className="text-primary" /><h3 className="text-sm font-semibold text-foreground">Valuation</h3></div>
              <div className="flex justify-between text-xs"><span className="text-emerald-700 dark:text-emerald-400">Assets: {fmtNum(assetTotal)}</span><span className="text-red-700 dark:text-red-400">Liabilities: {fmtNum(liabTotal)}</span></div>
              <p className="text-xs mt-1 text-muted-foreground">Net assets: <span className="font-bold text-foreground">{fmtNum(assetTotal - liabTotal)}</span></p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900/50 px-4 py-3 text-[11px] text-amber-700 dark:text-amber-300">
              Default terms: profit & loss by capital ratio, large withdrawals need 7-day notice. Aap inhein baad mein Terms page se badal sakte hain. Sharia review zaroori hai.
            </div>
          </div>
        )}
      </motion.div>

      {/* Nav buttons */}
      <div className="flex items-center gap-2 mt-5">
        {step > 0 && <button onClick={() => setStep(step - 1)} className="flex items-center gap-1 px-4 py-2.5 rounded-xl border border-border bg-card text-sm font-medium text-foreground"><ChevronLeft size={16} /> Back</button>}
        {step < steps.length - 1 ? (
          <button onClick={() => setStep(step + 1)} disabled={!canNext} className="ml-auto flex items-center gap-1 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium disabled:opacity-40">Next <ChevronRight size={16} /></button>
        ) : (
          <button onClick={handleSave} disabled={saving} className="ml-auto flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold disabled:opacity-50">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Create Business
          </button>
        )}
      </div>
    </div>
  );
}