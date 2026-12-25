const normalizeDate = (d) => {
  if (!d) return "";
  const s = String(d).trim();
  return s.length >= 10 ? s.slice(0, 10) : s;
};

const getTxFromId = (tx) => tx.from_account_id ?? tx.account_id ?? tx.accountId ?? null;
const getTxToId = (tx) => tx.to_account_id ?? tx.toAccountId ?? null;
const isTransferTx = (tx) => {
  const t = String(tx?.type || "").toLowerCase();
  return ["transfer", "transfer-out", "transfer_out", "transfer-in", "transfer_in"].includes(t);
};

export const EXPENSE_CATEGORIES = [
  "Dokandari",
  "Karachi / Mal",
  "Kiraya",
  "Bijli / Solar",
  "Chai / Nashta",
  "Transport",
  "Packing / Bags",
  "Repair / Maintenance",
  "Salary / Mazdoori",
  "Partner Draw",
  "Other",
];

export const INCOME_CATEGORIES = [
  "Sale",
  "Profit",
  "Wholesale",
  "Retail",
  "Mix",
  "Other",
];

export const PAYMENT_METHODS = ["Cash", "Easypaisa", "JazzCash", "Bank"];

export const SAVINGS_POTENTIAL_OPTIONS = [
  { id: "low", label: "Low (5%)", rate: 0.05 },
  { id: "medium", label: "Medium (15%)", rate: 0.15 },
  { id: "high", label: "High (25%)", rate: 0.25 },
];

export const DEFAULT_ACCOUNTS = [
  { id: "ALBURAQ", name: "ALBURAQ", starting_balance: 0 },
  { id: "DOKANDARI", name: "Dokandari", starting_balance: 0 },
  { id: "JAWAD_AHMAD", name: "JAWAD AHMAD", starting_balance: 0 },
];

export const SALE_DEDUCTION_RATES = {
  wholesale: 0.2,
  retail: 0.25,
  mix: 0.15,
};

export const todayISO = () => new Date().toISOString().slice(0, 10);

export const formatRs = (val) => {
  const n = Number(val) || 0;
  return `Rs. ${n.toLocaleString("en-PK")}`;
};

const PROFIT_PCT_KEY = "jlc_default_profit_pct_v1";

export const getDefaultProfitPercent = (mode = "wholesale") => {
  try {
    const raw = localStorage.getItem(PROFIT_PCT_KEY);
    if (raw) {
      const map = JSON.parse(raw);
      if (map && map[mode] !== undefined) return Number(map[mode]) || 0;
    }
  } catch {}
  if (mode === "retail") return 25;
  if (mode === "mix") return 15;
  return 20;
};

export const setDefaultProfitPercent = (pct, mode = "wholesale") => {
  try {
    const raw = localStorage.getItem(PROFIT_PCT_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[mode] = Number(pct) || 0;
    localStorage.setItem(PROFIT_PCT_KEY, JSON.stringify(map));
  } catch {}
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

export const computeAccountBalance = (account, transactions = []) => {
  if (!account) return 0;
  const opening = Number(account.starting_balance) || 0;
  let balance = opening;
  const accId = account.id;
  const accName = account.name;

  for (const tx of transactions) {
    const amount = Number(tx.amount) || 0;
    const type = String(tx.type || "").toLowerCase();
    const fromId = getTxFromId(tx);
    const toId = getTxToId(tx);

    const matchesFrom = fromId === accId || (accName && fromId === accName);
    const matchesTo = toId === accId || (accName && toId === accName);

    if (type === "income" && matchesTo) balance += amount;
    else if (type === "expense" && matchesFrom) balance -= amount;
    else if (isTransferTx(tx)) {
      if (matchesFrom) balance -= amount;
      if (matchesTo) balance += amount;
    }
  }
  return balance;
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

    return { accountId: acc.id, name: acc.name, income, expense, transferIn, transferOut, balance };
  });
};

export const computePartnerDistribution = (profitAmount = 0, partners = []) => {
  const profit = Math.max(0, Number(profitAmount) || 0);
  return partners.map((p) => {
    const pct = Number(p.share_percent) || 0;
    const assetBase = Number(p.asset_balance) || 0;
    const cashTaken = Number(p.cash_taken) || 0;
    const profitShare = (profit * pct) / 100;
    const remainingAsset = assetBase - cashTaken;
    return {
      id: p.id,
      name: p.name,
      accountId: p.account_id || p.id,
      sharePercent: pct,
      profitShare,
      assetBase,
      cashTaken,
      remainingAsset,
    };
  });
};

export const buildEveningCashSettlement = ({
  date,
  morningCash = 0,
  dayDokandari = 0,
  eveningExpense = 0,
  cashInHand = 0,
  saleMode = "wholesale",
  partners = [],
  partnerCashDraws = {},
  accounts = [],
}) => {
  const day = normalizeDate(date);
  const openCash = Math.max(0, Number(morningCash) || 0);
  const dokandari = Math.max(0, Number(dayDokandari) || 0);
  const expense = Math.max(0, Number(eveningExpense) || 0);
  const cash = Math.max(0, Number(cashInHand) || 0);

  const rate = SALE_DEDUCTION_RATES[saleMode] ?? SALE_DEDUCTION_RATES.wholesale;
  const grossActivity = Math.max(0, cash + expense - openCash);
  const todaySaleReal = Math.max(0, grossActivity * (1 - rate));
  const profitAmount = Math.max(0, todaySaleReal + dokandari - expense - openCash);

  const byName = (needle) =>
    accounts.find((a) => String(a.name || "").toLowerCase().includes(needle.toLowerCase()));

  const alburaq = byName("alburaq") || { id: "ALBURAQ", name: "ALBURAQ" };
  const dokandariAcc = byName("dokandari") || { id: "DOKANDARI", name: "Dokandari" };
  const jawad = byName("jawad ahmad") || byName("jawad") || { id: "JAWAD_AHMAD", name: "JAWAD AHMAD" };

  const updatedPartners = partners.map((p) => {
    const draw = Math.max(0, Number(partnerCashDraws[p.id] ?? p.cash_taken ?? 0) || 0);
    const assetBase = Number(p.asset_balance) || 0;
    return {
      ...p,
      cash_taken: draw,
      remaining_asset: assetBase - draw,
    };
  });

  const distribution = computePartnerDistribution(profitAmount, updatedPartners);

  const entries = [];
  if (todaySaleReal > 0) {
    entries.push({
      settlement_key: `settle_sale_${day}`,
      date: day,
      type: "transfer",
      category: "Dokandari",
      from_account_id: alburaq.id,
      to_account_id: dokandariAcc.id,
      amount: todaySaleReal,
      note: `Auto ${saleMode} sale real (${Math.round(rate * 100)}% deducted; cash ${cash}, exp ${expense})`,
    });
  }

  if (profitAmount > 0) {
    entries.push({
      settlement_key: `settle_profit_${day}`,
      date: day,
      type: "income",
      category: "Profit",
      from_account_id: alburaq.id,
      to_account_id: jawad.id,
      amount: profitAmount,
      note: `Auto profit from ${saleMode} (${day})`,
    });
  }

  for (const p of updatedPartners) {
    const draw = Number(partnerCashDraws[p.id] || 0);
    if (draw > 0) {
      entries.push({
        settlement_key: `settle_partner_draw_${day}_${p.id}`,
        date: day,
        type: "expense",
        category: "Partner Draw",
        from_account_id: p.account_id || p.id,
        to_account_id: null,
        amount: draw,
        note: `Partner cash draw deducted from ${p.name} assets`,
      });
    }
  }

  return {
    date: day,
    saleMode,
    deductionPercent: rate * 100,
    morningCash: openCash,
    dayDokandari: dokandari,
    eveningExpense: expense,
    cashInHand: cash,
    todaySaleReal,
    profitAmount,
    distribution,
    updatedPartners,
    entries,
  };
};
