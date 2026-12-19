import { useMemo, useState } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { AlertTriangle, TrendingUp, TrendingDown } from "lucide-react";
import { formatRs } from "@/lib/hisabDefaults";

const RANGES = [{ value: "7", label: "7D" }, { value: "30", label: "30D" }, { value: "90", label: "90D" }];
const NET_COLOR = "#6366f1";
const INCOME_COLOR = "#10b981";
const EXPENSE_COLOR = "#ef4444";
const CAT_PALETTE = ["#ef4444", "#f59e0b", "#8b5cf6", "#3b82f6", "#06b6d4"];

function linSlope(points) {
  const n = points.length;
  if (n < 2) return 0;
  const sumX = points.reduce((s, p) => s + p.x, 0);
  const sumY = points.reduce((s, p) => s + p.y, 0);
  const sumXY = points.reduce((s, p) => s + p.x * p.y, 0);
  const sumXX = points.reduce((s, p) => s + p.x * p.x, 0);
  const denom = n * sumXX - sumX * sumX;
  return denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
}

export default function ComparisonTrendChart({ transactions, accounts }) {
  const [range, setRange] = useState("30");
  const [mode, setMode] = useState("overview"); // overview | category

  const { data, warning, categoryLines, latestNet, netDelta } = useMemo(() => {
    const days = Number(range);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const dayMs = 86400000;
    const start = new Date(today.getTime() - (days - 1) * dayMs);
    const txs = [...transactions].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const byDate = {};
    txs.forEach((tx) => { (byDate[tx.date] ||= []).push(tx); });
    const bal = {};
    accounts.forEach((a) => { bal[a.id] = Number(a.starting_balance) || 0; });

    const catTotals = {};
    const out = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(start.getTime() + i * dayMs);
      const iso = d.toISOString().slice(0, 10);
      const dayTx = byDate[iso] || [];
      let income = 0, expense = 0;
      const catDay = {};
      for (const tx of dayTx) {
        const amt = Number(tx.amount) || 0;
        if (tx.type === "income") { income += amt; if (tx.to_account_id) bal[tx.to_account_id] = (bal[tx.to_account_id] || 0) + amt; }
        else if (tx.type === "expense") {
          expense += amt;
          if (tx.from_account_id) bal[tx.from_account_id] = (bal[tx.from_account_id] || 0) - amt;
          const c = tx.category || "Other";
          catDay[c] = (catDay[c] || 0) + amt;
          catTotals[c] = (catTotals[c] || 0) + amt;
        } else if (tx.type === "transfer") {
          if (tx.from_account_id) bal[tx.from_account_id] = (bal[tx.from_account_id] || 0) - amt;
          if (tx.to_account_id) bal[tx.to_account_id] = (bal[tx.to_account_id] || 0) + amt;
        }
      }
      let net = 0;
      accounts.forEach((a) => { const b = bal[a.id] || 0; net += a.role === "liability" ? -b : b; });
      const label = d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      out.push({ label, income, expense, net: Math.round(net), catDay });
    }

    // top categories + cumulative
    const topCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c]) => c);
    const categoryLines = topCats.map((c, i) => ({ key: "cum_" + c, name: c, color: CAT_PALETTE[i % CAT_PALETTE.length] }));
    const runCat = {}; topCats.forEach((c) => runCat[c] = 0);
    out.forEach((d) => { topCats.forEach((c) => { runCat[c] += (d.catDay[c] || 0); d["cum_" + c] = Math.round(runCat[c]); }); });

    // projection on net (last 7 slope)
    const last7 = out.slice(-7).map((d, i) => ({ x: i, y: d.net }));
    const slope = linSlope(last7);
    const lastNet = out[out.length - 1]?.net || 0;
    const proj = [];
    for (let p = 1; p <= 3; p++) {
      const d = new Date(today.getTime() + p * dayMs);
      const label = d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      proj.push({ label, netProj: Math.round(lastNet + slope * p), isProj: true });
    }
    const bridge = { ...out[out.length - 1], netProj: lastNet };
    const fullData = [...out.slice(0, -1), bridge, ...proj];

    // warning
    const incSlope = linSlope(out.slice(-7).map((d, i) => ({ x: i, y: d.income })));
    const expSlope = linSlope(out.slice(-7).map((d, i) => ({ x: i, y: d.expense })));
    let warning = null;
    if (expSlope > incSlope && expSlope > 0) warning = { type: "down", text: "خرچ آمدن سے تیزی سے بڑھ رہا ہے — اگر ییسا رہا تو نیٹ گریگا۔" };
    else if (incSlope > expSlope && incSlope > 0) warning = { type: "up", text: "آمدن خرچ سے تیز بڑھ رہی ہے — نیٹ بڑھے گا اگر ییسا رہا۔" };

    const firstNet = out[0]?.net || 0;
    return { data: fullData, warning, categoryLines, latestNet: lastNet, netDelta: lastNet - firstNet };
  }, [transactions, accounts, range]);

  const up = netDelta >= 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-slate-700">Comparison · مقابلہ</h3>
        <div className="flex gap-1 bg-slate-100 rounded-lg p-0.5">
          {RANGES.map((r) => (
            <button key={r.value} onClick={() => setRange(r.value)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${range === r.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-1.5 mb-3">
        <button onClick={() => setMode("overview")} className={`flex-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${mode === "overview" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500"}`}>Overview</button>
        <button onClick={() => setMode("category")} className={`flex-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${mode === "category" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-500"}`}>By Category</button>
      </div>

      <div className="flex items-baseline gap-2 mb-2">
        <span className="text-2xl font-bold font-heading text-slate-900 tabular-nums">{formatRs(latestNet)}</span>
        <span className={`text-xs font-semibold flex items-center gap-0.5 ${up ? "text-emerald-600" : "text-red-500"}`}>
          {up ? <TrendingUp size={13} /> : <TrendingDown size={13} />} {Math.abs(netDelta).toLocaleString()}
        </span>
        <span className="text-[11px] text-slate-400">net</span>
      </div>

      <div className="h-44 -mx-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 8, left: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={24} />
            <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={36} tickFormatter={(v) => Math.abs(v) >= 1000 ? (v / 1000) + "k" : v} />
            <Tooltip
              contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12, padding: "8px 10px" }}
              formatter={(v) => formatRs(Number(v) || 0)}
              labelStyle={{ color: "#64748b", fontWeight: 600 }}
            />
            {mode === "overview" ? (
              <>
                <Line type="monotone" dataKey="net" name="Net" stroke={NET_COLOR} strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="income" name="Income" stroke={INCOME_COLOR} strokeWidth={1.8} dot={false} />
                <Line type="monotone" dataKey="expense" name="Expense" stroke={EXPENSE_COLOR} strokeWidth={1.8} dot={false} />
                <Line type="monotone" dataKey="netProj" name="Projection" stroke={NET_COLOR} strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls />
              </>
            ) : (
              categoryLines.length > 0 ? categoryLines.map((cl) => (
                <Line key={cl.key} type="monotone" dataKey={cl.key} name={cl.name} stroke={cl.color} strokeWidth={2} dot={false} />
              )) : <Line dataKey="net" stroke="#cbd5e1" dot={false} />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
        {mode === "overview" ? (
          <>
            <Legend color={NET_COLOR} label="Net / Total" />
            <Legend color={INCOME_COLOR} label="Income" />
            <Legend color={EXPENSE_COLOR} label="Expense" />
            <Legend color={NET_COLOR} label="Projection" dashed />
          </>
        ) : categoryLines.map((cl) => (
          <Legend key={cl.key} color={cl.color} label={cl.name} />
        ))}
      </div>

      {warning && (
        <div className={`mt-3 flex items-start gap-2 rounded-xl px-3 py-2 text-[11px] font-medium ${warning.type === "down" ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"}`}>
          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
          <span>{warning.text}</span>
        </div>
      )}
    </div>
  );
}

function Legend({ color, label, dashed }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
      <span className="inline-block w-4 h-0.5 rounded-full" style={{ backgroundColor: color, borderTop: dashed ? `2px dashed ${color}` : undefined }} />
      {label}
    </span>
  );
}