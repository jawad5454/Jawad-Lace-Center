import { useMemo, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";

const RANGES = [
  { value: "7", label: "7D" },
  { value: "30", label: "30D" },
  { value: "90", label: "90D" },
];

const METRICS = [
  { key: "value", label: "Total Value", color: "#0f172a" },
  { key: "income", label: "Income", color: "#10b981" },
  { key: "expense", label: "Expenses", color: "#ef4444" },
  { key: "fazool", label: "Fazool Kharch", color: "#f59e0b" },
];

export default function HisabTrendlines({ transactions, accounts }) {
  const [range, setRange] = useState("30");
  const [metric, setMetric] = useState("value");

  const data = useMemo(() => {
    const days = Number(range);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dayMs = 86400000;
    const start = new Date(today.getTime() - (days - 1) * dayMs);

    // tx sorted ascending by date
    const txs = [...transactions].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const byDate = {};
    txs.forEach((tx) => { (byDate[tx.date] ||= []).push(tx); });

    // running balance per account
    const bal = {};
    accounts.forEach((a) => { bal[a.id] = Number(a.starting_balance) || 0; });

    const out = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(start.getTime() + i * dayMs);
      const iso = d.toISOString().slice(0, 10);
      const dayTx = byDate[iso] || [];
      let income = 0, expense = 0, fazool = 0;
      for (const tx of dayTx) {
        const amt = Number(tx.amount) || 0;
        if (tx.type === "income") { income += amt; if (tx.to_account_id) bal[tx.to_account_id] = (bal[tx.to_account_id] || 0) + amt; }
        else if (tx.type === "expense") { expense += amt; if (tx.from_account_id) bal[tx.from_account_id] = (bal[tx.from_account_id] || 0) - amt; if (tx.savings_potential === "100") fazool += amt; }
        else if (tx.type === "transfer") {
          if (tx.from_account_id) bal[tx.from_account_id] = (bal[tx.from_account_id] || 0) - amt;
          if (tx.to_account_id) bal[tx.to_account_id] = (bal[tx.to_account_id] || 0) + amt;
        }
      }
      // net worth at end of this day
      let net = 0;
      accounts.forEach((a) => { const b = bal[a.id] || 0; net += a.role === "liability" ? -b : b; });
      const label = d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      out.push({ date: iso, label, value: Math.round(net), income, expense, fazool });
    }
    return out;
  }, [transactions, accounts, range]);

  const current = METRICS.find((m) => m.key === metric);
  const latest = data[data.length - 1] || {};
  const first = data[0] || {};
  const delta = (latest[current.key] || 0) - (first[current.key] || 0);
  const up = delta >= 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-slate-700">Trendline · رجحان</h3>
        <div className="flex gap-1 bg-slate-100 rounded-lg p-0.5">
          {RANGES.map((r) => (
            <button key={r.value} onClick={() => setRange(r.value)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${range === r.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-1.5 mb-3 overflow-x-auto pb-1">
        {METRICS.map((m) => (
          <button key={m.key} onClick={() => setMetric(m.key)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-semibold border-2 transition-colors ${metric === m.key ? "text-white" : "bg-white border-slate-200 text-slate-600"}`}
            style={metric === m.key ? { backgroundColor: m.color, borderColor: m.color } : {}}>
            {m.label}
          </button>
        ))}
      </div>

      <div className="flex items-baseline gap-2 mb-2">
        <span className="text-2xl font-bold font-heading text-slate-900 tabular-nums">
          {current.key === "value" ? "Rs " : ""}{Math.round(latest[current.key] || 0).toLocaleString()}
        </span>
        <span className={`text-xs font-semibold ${up ? "text-emerald-600" : "text-red-500"}`}>
          {up ? "▲" : "▼"} {Math.abs(Math.round(delta)).toLocaleString()}
        </span>
        <span className="text-[11px] text-slate-400">vs {first.label}</span>
      </div>

      <div className="h-44 -mx-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 8, left: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={current.color} stopOpacity={0.25} />
                <stop offset="100%" stopColor={current.color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={24} />
            <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={36} tickFormatter={(v) => v >= 1000 ? (v / 1000) + "k" : v} />
            <Tooltip
              contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12, padding: "8px 10px" }}
              formatter={(v) => ["Rs " + Number(v).toLocaleString(), current.label]}
              labelStyle={{ color: "#64748b", fontWeight: 600 }}
            />
            <Area type="monotone" dataKey={current.key} stroke={current.color} strokeWidth={2.5} fill="url(#grad)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}