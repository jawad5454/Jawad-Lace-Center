import React, { useState } from "react";
import { buildEveningCashSettlement } from "@/lib/hisabDefaults";

export default function MMEveningSettlementCard({
  accounts = [],
  todaySaleReal = 0,
  defaultProfit = 0,
  onApplySettlement,
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [cashInHand, setCashInHand] = useState("");
  const [profitAmount, setProfitAmount] = useState(String(defaultProfit || ""));
  const [statusMsg, setStatusMsg] = useState("");

  const handleRun = (e) => {
    e.preventDefault();
    const plan = buildEveningCashSettlement({
      date,
      cashInHand: Number(cashInHand) || 0,
      todaySaleReal: Number(todaySaleReal) || 0,
      profitAmount: Number(profitAmount) || 0,
      accounts,
    });
    if (onApplySettlement) {
      onApplySettlement(plan);
    }
    setStatusMsg(`Ready: ${plan.entries.length} auto entry for ${date}`);
  };

  return (
    <form onSubmit={handleRun} className="bg-card border border-border rounded-xl p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <strong className="text-xs font-extrabold">Evening Cash Auto-Settlement</strong>
        <span className="text-[11px] text-muted-foreground">Sale Real: {Number(todaySaleReal || 0).toLocaleString()}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="px-2 py-1.5 rounded-lg border border-border bg-background text-xs" />
        <input type="number" value={cashInHand} onChange={(e) => setCashInHand(e.target.value)} placeholder="Cash in Hand" className="px-2 py-1.5 rounded-lg border border-border bg-background text-xs font-bold" />
        <input type="number" value={profitAmount} onChange={(e) => setProfitAmount(e.target.value)} placeholder="Profit" className="px-2 py-1.5 rounded-lg border border-border bg-background text-xs font-bold" />
      </div>
      <button type="submit" className="w-full py-2 rounded-lg bg-slate-900 text-white text-xs font-bold">
        Auto Transfer (ALBURAQ → Dokandari & Profit → JAWAD AHMAD)
      </button>
      {statusMsg && <div className="text-[11px] text-emerald-700 font-semibold">{statusMsg}</div>}
    </form>
  );
}
