/**
 * Money Manager Helpers:
 * 1) Carry Over (month & year, no duplicate tx)
 * 2) Monthly -> Weekly dropdown grouping
 * 3) Stats without transfer-expense + per-account breakdown
 * 4) Evening cash-in-hand auto-settlement (ALBURAQ -> Dokandari, Profit -> JAWAD AHMAD)
 */

const normalizeDate = (d) => {
  if (!d) return "";
  const s = String(d).trim();
  return s.length >= 10 ? s.slice(0, 10) : s;
};

const getTxFromId = (tx) => tx.from_account_id ?? tx.account_id ?? tx.accountId ?? null;
const getTxToId = (tx) => tx.to_account_id ?? tx.toAccountId ?? null;
const isTransferTx = (tx) => {
  const t = String(tx?.type || "").toLowerCase();
  return t === "transfer" || t === "transfer-out" || t === "transfer_out" || t === "transfer-in" || t === "transfer_in";
};

export const getPeriodRange = (mode = "month", anchorDate = new Date()) => {
  const d = anchorDate instanceof Date ? anchorDate : new Date(anchorDate);
  const y = d.getFullYear();
  const m = d.getMonth();

  if (mode === "year") {
    return { periodStart: `${y}-01-01`, periodEnd: `${y}-12-31`, label: `${y}` };
  }

  const lastDay = new Date(y, m + 1, 0).getDate();
  const mm = String(m + 1).padStart(2, "0");
  const dd = String(lastDay).padStart(2, "0");
  return { periodStart: `${y}-${mm}-01`, periodEnd: `${y}-${mm}-${dd}`, label: `${y}-${mm}` };
};

export const getAccountCarryOver = (account, transactions = [], periodStart) => {
  const openingBalance = Number(account?.starting_balance) || 0;
  if (!periodStart) return openingBalance;

  let carryOver = openingBalance;
  const accId = account.id;

  for (const tx of transactions) {
    const txDate = normalizeDate(tx?.date);
    if (!txDate || txDate >= periodStart) continue;

    const amount = Number(tx.amount) || 0;
    const type = String(tx.type || "").toLowerCase();
    const fromId = getTxFromId(tx);
    const toId = getTxToId(tx);

    if (type === "income" && toId === accId) carryOver += amount;
    else if (type === "expense" && fromId === accId) carryOver -= amount;
    else if (isTransferTx(tx)) {
      if (fromId === accId) carryOver -= amount;
      if (toId === accId) carryOver += amount;
    }
  }
  return carryOver;
};

export const getAccountPeriodBalance = (account, transactions = [], periodStart, periodEnd) => {
  const openingBalance = getAccountCarryOver(account, transactions, periodStart);
  let periodNet = 0;
  const accId = account.id;

  for (const tx of transactions) {
    const txDate = normalizeDate(tx?.date);
    if (!txDate) continue;
    if (periodStart && txDate < periodStart) continue;
    if (periodEnd && txDate > periodEnd) continue;

    const amount = Number(tx.amount) || 0;
    const type = String(tx.type || "").toLowerCase();
    const fromId = getTxFromId(tx);
    const toId = getTxToId(tx);

    if (type === "income" && toId === accId) periodNet += amount;
    else if (type === "expense" && fromId === accId) periodNet -= amount;
    else if (isTransferTx(tx)) {
      if (fromId === accId) periodNet -= amount;
      if (toId === accId) periodNet += amount;
    }
  }

  return { openingBalance, periodNet, closingBalance: openingBalance + periodNet };
};

export const buildAutoCarryOverSummary = (accounts = [], transactions = [], mode = "month", anchorDate = new Date()) => {
  const { periodStart, periodEnd, label } = getPeriodRange(mode, anchorDate);
  const rows = accounts.map((acc) => {
    const stats = getAccountPeriodBalance(acc, transactions, periodStart, periodEnd);
    return {
      accountId: acc.id,
      name: acc.name,
      mode,
      periodLabel: label,
      periodStart,
      periodEnd,
      openingBalance: stats.openingBalance,
      periodNet: stats.periodNet,
      closingBalance: stats.closingBalance,
      nextPeriodOpeningBalance: stats.closingBalance,
    };
  });

  return {
    mode,
    periodLabel: label,
    periodStart,
    periodEnd,
    rows,
    totalOpening: rows.reduce((s, r) => s + r.openingBalance, 0),
    totalClosing: rows.reduce((s, r) => s + r.closingBalance, 0),
  };
};

/**
 * Monthly -> Weekly report buckets for a selected YYYY-MM month
 */
export const getMonthlyWeeklyBreakdown = (monthKey, transactions = []) => {
  const [yearStr, monthStr] = String(monthKey || "").split("-");
  const y = Number(yearStr);
  const m = Number(monthStr);
  if (!y || !m) return [];

  const lastDay = new Date(y, m, 0).getDate();
  const weeks = [];
  let weekNum = 1;

  for (let startDay = 1; startDay <= lastDay; startDay += 7) {
    const endDay = Math.min(startDay + 6, lastDay);
    const startDate = `${y}-${String(m).padStart(2, "0")}-${String(startDay).padStart(2, "0")}`;
    const endDate = `${y}-${String(m).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`;

    const weekTx = transactions.filter((tx) => {
      const d = normalizeDate(tx?.date);
      return d >= startDate && d <= endDate;
    });

    const income = weekTx
      .filter((tx) => String(tx.type || "").toLowerCase() === "income")
      .reduce((s, tx) => s + (Number(tx.amount) || 0), 0);

    const expenseExcludingTransfers = weekTx
      .filter((tx) => String(tx.type || "").toLowerCase() === "expense" && !isTransferTx(tx))
      .reduce((s, tx) => s + (Number(tx.amount) || 0), 0);

    weeks.push({
      week: weekNum,
      label: `Week ${weekNum} (${startDate} to ${endDate})`,
      startDate,
      endDate,
      income,
      expense: expenseExcludingTransfers,
      net: income - expenseExcludingTransfers,
      transactions: weekTx,
    });
    weekNum += 1;
  }
  return weeks;
};

/**
 * Stats breakdown: excludes transfer expenses from totals,
 * and computes separate metrics per selected / configured account.
 */
export const getAccountStatsBreakdown = (accounts = [], transactions = [], selectedAccountIds = []) => {
  const targetAccounts =
    Array.isArray(selectedAccountIds) && selectedAccountIds.length > 0
      ? accounts.filter((a) => selectedAccountIds.includes(a.id) || selectedAccountIds.includes(a.name))
      : accounts;

  return targetAccounts.map((acc) => {
    let income = 0;
    let expense = 0;
    let transferIn = 0;
    let transferOut = 0;

    for (const tx of transactions) {
      const amt = Number(tx.amount) || 0;
      const type = String(tx.type || "").toLowerCase();
      const fromId = getTxFromId(tx);
      const toId = getTxToId(tx);

      if (type === "income" && (toId === acc.id || toId === acc.name)) income += amt;
      else if (type === "expense" && !isTransferTx(tx) && (fromId === acc.id || fromId === acc.name)) expense += amt;
      else if (isTransferTx(tx)) {
        if (fromId === acc.id || fromId === acc.name) transferOut += amt;
        if (toId === acc.id || toId === acc.name) transferIn += amt;
      }
    }

    const opening = Number(acc.starting_balance) || 0;
    const balance = opening + income - expense + transferIn - transferOut;

    return {
      accountId: acc.id,
      name: acc.name,
      income,
      expense, // transfer expense intentionally excluded
      transferIn,
      transferOut,
      balance,
    };
  });
};

/**
 * Evening Cash-in-Hand Auto Settlement:
 * 1) Transfers Today Sale Real from ALBURAQ to Dokandari for that date
 * 2) Records Income from Profit under JAWAD AHMAD (category: "Profit")
 * Uses deterministic settlement_key to prevent duplicate entries.
 */
export const buildEveningCashSettlement = ({
  date,
  cashInHand,
  todaySaleReal,
  profitAmount = 0,
  accounts = [],
}) => {
  const day = normalizeDate(date);
  const saleReal = Math.max(0, Number(todaySaleReal) || 0);
  const profit = Math.max(0, Number(profitAmount) || 0);
  const cash = Math.max(0, Number(cashInHand) || 0);

  const byName = (needle) =>
    accounts.find((a) => String(a.name || "").toLowerCase().includes(needle.toLowerCase()));

  const alburaq = byName("alburaq") || { id: "ALBURAQ", name: "ALBURAQ" };
  const dokandari = byName("dokandari") || { id: "DOKANDARI", name: "Dokandari" };
  const jawad = byName("jawad ahmad") || byName("jawad") || { id: "JAWAD_AHMAD", name: "JAWAD AHMAD" };

  const entries = [];

  if (saleReal > 0) {
    entries.push({
      settlement_key: `settle_sale_${day}`,
      date: day,
      type: "transfer",
      category: "Dokandari",
      from_account_id: alburaq.id,
      to_account_id: dokandari.id,
      amount: saleReal,
      note: `Auto evening settlement: Today Sale Real (Cash in hand: ${cash})`,
    });
  }

  if (profit > 0) {
    entries.push({
      settlement_key: `settle_profit_${day}`,
      date: day,
      type: "income",
      category: "Profit",
      from_account_id: alburaq.id,
      to_account_id: jawad.id,
      amount: profit,
      note: `Auto evening settlement: Income from Profit (${day})`,
    });
  }

  return {
    date: day,
    cashInHand: cash,
    todaySaleReal: saleReal,
    profitAmount: profit,
    entries,
  };
};
