import React, { useState, useEffect } from "react";
import { buildEveningCashSettlement } from "@/lib/hisabDefaults";

const DEFAULT_PARTNERS = [
  { id: "p_jawad", name: "JAWAD AHMAD", account_id: "JAWAD_AHMAD", share_percent: 50, asset_balance: 0, cash_taken: 0 },
  { id: "p_partner2", name: "Partner 2", account_id: "PARTNER_2", share_percent: 50, asset_balance: 0, cash_taken: 0 },
];

export default function MMEveningSettlementCard({
  accounts = [],
  defaultMorningCash = 50,
  defaultDokandari = 0,
  onApplySettlement,
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [morningCash, setMorningCash] = useState(String(defaultMorningCash));
  const [dayDokandari, setDayDokandari] = useState(String(defaultDokandari));
  const [eveningExpense, setEveningExpense] = useState("");
  const [cashInHand, setCashInHand] = useState("");
  const [saleMode, setSaleMode] = useState("wholesale"); // wholesale (-20%), retail (-25%), mix (-15%)

  const [partners, setPartners] = useState(() => {
    try {
      const s = localStorage.getItem("jlc_partners_v1");
      return s ? JSON.parse(s) : DEFAULT_PARTNERS;
    } catch {
      return DEFAULT_PARTNERS;
    }
  });
  const [newPartnerName, setNewPartnerName] = useState("");
  const [newShare, setNewShare] = useState("");
  const [newAsset, setNewAsset] = useState("");
  const [partnerDraws, setPartnerDraws] = useState({});
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    try { localStorage.setItem("jlc_partners_v1", JSON.stringify(partners)); } catch {}
  }, [partners]);

  const addPartner = (e) => {
    e.preventDefault();
    if (!newPartnerName.trim()) return;
    const id = `p_${Date.now()}`;
    setPartners((prev) => [
      ...prev,
      {
        id,
        name: newPartnerName.trim(),
        account_id: id.toUpperCase(),
        share_percent: Number(newShare) || 0,
        asset_balance: Number(newAsset) || 0,
        cash_taken: 0,
      },
    ]);
    setNewPartnerName("");
    setNewShare("");
    setNewAsset("");
  };

  const handleRun = (e) => {
    e.preventDefault();
    const plan = buildEveningCashSettlement({
      date,
      morningCash: Number(morningCash) || 0,
      dayDokandari: Number(dayDokandari) || 0,
      eveningExpense: Number(eveningExpense) || 0,
      cashInHand: Number(cashInHand) || 0,
      saleMode,
      partners,
      partnerCashDraws: partnerDraws,
      accounts,
    });
    setPartners(plan.updatedPartners);
    setSummary(plan);
    if (onApplySettlement) onApplySettlement(plan);
  };

  return (
    <div className="bg-card border border-border rounded-xl p-3 space-y-3">
      <div className="flex items-center justify-between">
        <strong className="text-xs font-extrabold">Evening Cash & Partners Auto-Settlement</strong>
        <span className="text-[11px] text-muted-foreground">
          {saleMode === "wholesale" ? "-20%" : saleMode === "retail" ? "-25%" : "-15%"}
        </span>
      </div>

      <form onSubmit={handleRun} className="space-y-2">
        <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-lg">
          {[
            { id: "wholesale", label: "Wholesale (-20%)" },
            { id: "retail", label: "Retail (-25%)" },
            { id: "mix", label: "Mix (-15%)" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSaleMode(m.id)}
              className={`py-1.5 rounded text-[11px] font-bold ${
                saleMode === m.id ? "bg-slate-900 text-white" : "text-slate-700"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="px-2 py-1.5 rounded-lg border border-border bg-background text-xs" />
          <input type="number" value={morningCash} onChange={(e) => setMorningCash(e.target.value)} placeholder="Morning Cash" className="px-2 py-1.5 rounded-lg border border-border bg-background text-xs" />
          <input type="number" value={dayDokandari} onChange={(e) => setDayDokandari(e.target.value)} placeholder="Day Dokandari" className="px-2 py-1.5 rounded-lg border border-border bg-background text-xs" />
          <input type="number" value={eveningExpense} onChange={(e) => setEveningExpense(e.target.value)} placeholder="Expense" className="px-2 py-1.5 rounded-lg border border-border bg-background text-xs font-bold" />
          <input type="number" value={cashInHand} onChange={(e) => setCashInHand(e.target.value)} placeholder="Cash in Hand" className="col-span-2 px-2 py-1.5 rounded-lg border border-border bg-background text-xs font-bold" />
        </div>

        <button type="submit" className="w-full py-2 rounded-lg bg-slate-900 text-white text-xs font-bold">
          Auto Calculate & Settle
        </button>
      </form>

      {/* Partners Setup & Cash Draw */}
      <div className="border-t border-border pt-2 space-y-2">
        <div className="text-[11px] font-extrabold">Partners (% Share & Assets)</div>
        <div className="grid grid-cols-4 gap-1.5">
          <input value={newPartnerName} onChange={(e) => setNewPartnerName(e.target.value)} placeholder="Name" className="px-2 py-1 rounded border border-border text-[11px]" />
          <input type="number" value={newShare} onChange={(e) => setNewShare(e.target.value)} placeholder="%" className="px-2 py-1 rounded border border-border text-[11px]" />
          <input type="number" value={newAsset} onChange={(e) => setNewAsset(e.target.value)} placeholder="Assets" className="px-2 py-1 rounded border border-border text-[11px]" />
          <button type="button" onClick={addPartner} className="rounded bg-slate-800 text-white text-[11px] font-bold">Add</button>
        </div>

        <div className="space-y-1.5">
          {partners.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-2 text-[11px] bg-slate-50 p-2 rounded-lg">
              <div>
                <strong>{p.name}</strong> ({p.share_percent}%) · Asset: {Number(p.remaining_asset ?? p.asset_balance ?? 0).toLocaleString()}
              </div>
              <input
                type="number"
                value={partnerDraws[p.id] ?? ""}
                onChange={(e) => setPartnerDraws((prev) => ({ ...prev, [p.id]: e.target.value }))}
                placeholder="Cash taken"
                className="w-24 px-2 py-1 rounded border border-border bg-white text-[11px]"
              />
            </div>
          ))}
        </div>
      </div>

      {summary && (
        <div className="border-t border-border pt-2 space-y-1 text-[11px]">
          <div><strong>Today Sale Real:</strong> {summary.todaySaleReal.toLocaleString()}</div>
          <div><strong>Profit:</strong> {summary.profitAmount.toLocaleString()}</div>
          {summary.distribution.map((d) => (
            <div key={d.id}>
              {d.name}: Share {d.profitShare.toLocaleString()} | Left Asset {d.remainingAsset.toLocaleString()}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
