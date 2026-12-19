import { formatRs } from "@/lib/hisabDefaults";

// Party type metadata
export const PARTY_TYPES = [
  { value: "customer", label: "Customer", labelUr: "کسٹمر", color: "#3b82f6" },
  { value: "supplier", label: "Supplier", labelUr: "سپلائر", color: "#8b5cf6" },
  { value: "other", label: "Other", labelUr: "دیگر", color: "#64748b" },
];

export const partyTypeMeta = (type) => PARTY_TYPES.find((p) => p.value === type) || PARTY_TYPES[2];

// Compute current balance for a party from entries.
// Positive balance = party owes you (udhaar/dain). Negative = you owe party.
// give increases balance (you gave more credit), receive decreases it.
export function computePartyBalance(party, entries) {
  let bal = Number(party.opening_balance) || 0;
  for (const e of entries) {
    if (e.party_id !== party.id) continue;
    const amt = Number(e.amount) || 0;
    if (e.type === "give") bal += amt;
    else if (e.type === "receive") bal -= amt;
  }
  return bal;
}

export function lastActivityDate(party, entries) {
  const partyEntries = entries.filter((e) => e.party_id === party.id);
  if (partyEntries.length === 0) return party.created_date || "";
  return partyEntries
    .map((e) => e.date)
    .sort()
    .reverse()[0];
}

// Totals across all parties
export function khataTotals(parties, entries) {
  let dain = 0; // parties owe you
  let udhaar = 0; // you owe parties
  parties.forEach((p) => {
    const b = computePartyBalance(p, entries);
    if (b > 0) dain += b;
    else if (b < 0) udhaar += -b;
  });
  return { dain, udhaar };
}

export const todayISO = () => new Date().toISOString().slice(0, 10);

export const fmtRs = formatRs;