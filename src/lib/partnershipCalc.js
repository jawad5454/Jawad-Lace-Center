// Pure helpers for partnership capital %, profit/loss sharing, and period totals.

export const formatPKR = (n) => {
  const v = Number(n) || 0;
  return "Rs " + v.toLocaleString("en-PK");
};

export const fmtNum = (n) => (Number(n) || 0).toLocaleString("en-PK");

export const dateKey = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  if (isNaN(dt)) return "";
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export const todayKey = () => dateKey(new Date());

export const monthStartKey = (d) => {
  const dt = d ? new Date(d) : new Date();
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-01`;
};

// Derive each partner's ownership % from current_capital
export const computeShares = (partners) => {
  const total = partners.reduce((s, p) => s + (Number(p.current_capital) || 0), 0);
  return partners.map((p) => ({
    ...p,
    share_pct: total > 0 ? ((Number(p.current_capital) || 0) / total) * 100 : 0,
  }));
};

// Net assets from valuation register (assets - liabilities)
export const computeNetAssets = (items) => {
  const assets = items.filter((i) => i.type === "asset").reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const liabilities = items.filter((i) => i.type === "liability").reduce((s, i) => s + (Number(i.amount) || 0), 0);
  return { assets, liabilities, net: assets - liabilities };
};

// Aggregate transactions for a period range [start, end] (inclusive date keys)
export const aggregateTx = (txs, startDate, endDate) => {
  const inRange = txs.filter((t) => {
    const k = dateKey(t.date);
    return k && k >= startDate && k <= endDate;
  });
  let total_sales = 0, total_cost = 0, operating_expenses = 0;
  inRange.forEach((t) => {
    const amt = Number(t.amount) || 0;
    if (t.type === "sale") total_sales += amt;
    else if (t.type === "cost_of_goods") total_cost += amt;
    else if (t.type === "operating_expense") operating_expenses += amt;
  });
  const net_profit = total_sales - total_cost - operating_expenses;
  return { total_sales, total_cost, operating_expenses, net_profit, txCount: inRange.length };
};

// Distribute profit/loss among partners per the chosen method.
// method: "agreed_ratio" | "capital_ratio" | "hybrid"
// For profit: agreed_ratio uses profit_ratios; capital_ratio uses capital %.
// For loss (net_profit < 0): always by capital % (Islamic default).
// hybrid: agreed ratios for profit but floored so none exceeds capital share beyond capital; simplified here = capital_ratio.
export const distributePL = (netProfit, partners, terms) => {
  const method = terms?.profit_method || "capital_ratio";
  const partnersWithShares = computeShares(partners);
  const isLoss = netProfit < 0;
  const absAmt = Math.abs(netProfit);

  let shares = {};
  if (isLoss || method === "capital_ratio" || method === "hybrid") {
    // by capital
    const total = partnersWithShares.reduce((s, p) => s + (Number(p.current_capital) || 0), 0);
    partnersWithShares.forEach((p) => {
      const pct = total > 0 ? ((Number(p.current_capital) || 0) / total) * 100 : 0;
      shares[p.id] = { share_pct: pct, share_amount: (absAmt * pct) / 100, capital: Number(p.current_capital) || 0 };
    });
  } else if (method === "agreed_ratio") {
    const ratios = terms.profit_ratios || {};
    let totalRatio = 0;
    partnersWithShares.forEach((p) => { totalRatio += Number(ratios[p.id]) || 0; });
    if (totalRatio <= 0) {
      // fallback to capital
      const total = partnersWithShares.reduce((s, p) => s + (Number(p.current_capital) || 0), 0);
      partnersWithShares.forEach((p) => {
        const pct = total > 0 ? ((Number(p.current_capital) || 0) / total) * 100 : 0;
        shares[p.id] = { share_pct: pct, share_amount: (absAmt * pct) / 100, capital: Number(p.current_capital) || 0 };
      });
    } else {
      partnersWithShares.forEach((p) => {
        const pct = (Number(ratios[p.id]) || 0);
        shares[p.id] = { share_pct: pct, share_amount: (absAmt * pct) / 100, capital: Number(p.current_capital) || 0 };
      });
    }
  }
  // sign the amounts
  Object.keys(shares).forEach((id) => {
    shares[id].share_amount = isLoss ? -shares[id].share_amount : shares[id].share_amount;
  });
  return shares;
};

export const periodLabel = (startKey, endKey) => {
  if (startKey === endKey) return startKey;
  return `${startKey} → ${endKey}`;
};