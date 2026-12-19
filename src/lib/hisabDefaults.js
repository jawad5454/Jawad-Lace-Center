/**
 * Account Balance Carry Over
 * Calculates balance before and through a selected period.
 * No duplicate carry-over transactions are created.
 */

export const getAccountCarryOver = (
  account,
  transactions,
  periodStart
) => {
  const openingBalance = Number(account.starting_balance) || 0;

  let carryOver = openingBalance;

  for (const tx of transactions) {
    if (!tx.date || tx.date >= periodStart) continue;

    const amount = Number(tx.amount) || 0;

    if (
      tx.type === "income" &&
      tx.to_account_id === account.id
    ) {
      carryOver += amount;
    }

    if (
      tx.type === "expense" &&
      tx.from_account_id === account.id
    ) {
      carryOver -= amount;
    }

    if (tx.type === "transfer") {
      if (tx.from_account_id === account.id) {
        carryOver -= amount;
      }

      if (tx.to_account_id === account.id) {
        carryOver += amount;
      }
    }
  }

  return carryOver;
};

export const getAccountPeriodBalance = (
  account,
  transactions,
  periodStart,
  periodEnd
) => {
  let balance = getAccountCarryOver(
    account,
    transactions,
    periodStart
  );

  for (const tx of transactions) {
    if (!tx.date) continue;

    if (tx.date < periodStart || tx.date > periodEnd) {
      continue;
    }

    const amount = Number(tx.amount) || 0;

    if (
      tx.type === "income" &&
      tx.to_account_id === account.id
    ) {
      balance += amount;
    }

    if (
      tx.type === "expense" &&
      tx.from_account_id === account.id
    ) {
      balance -= amount;
    }

    if (tx.type === "transfer") {
      if (tx.from_account_id === account.id) {
        balance -= amount;
      }

      if (tx.to_account_id === account.id) {
        balance += amount;
      }
    }
  }

  return balance;
};
