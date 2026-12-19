import { useCallback, useState } from "react";

const STORAGE_KEY = "stock_combined_branches";

/**
 * "All branches combined" option — every branch's need is summed into one
 * total so a single purchase trip covers all shops.
 */
export function getCombinedMode() {
  try { return localStorage.getItem(STORAGE_KEY) === "1"; } catch (e) { return false; }
}

export function setCombinedMode(on) {
  try { localStorage.setItem(STORAGE_KEY, on ? "1" : "0"); } catch (e) {}
}

export function useCombinedMode() {
  const [on, setOn] = useState(getCombinedMode);
  const update = useCallback((value) => { setCombinedMode(value); setOn(value); }, []);
  return [on, update];
}

const groupKeyOf = (item) => `${item.category || ""}__${(item.name || "").trim()}`;

/**
 * Groups the branch copies of the same product (same category + name).
 * A group never holds two items of the same branch.
 */
export function groupItemsAcrossBranches(items) {
  const byKey = new Map();
  const groups = [];
  for (const item of items || []) {
    const key = groupKeyOf(item);
    const candidates = byKey.get(key) || [];
    let group = candidates.find((g) => !g.items.some((i) => i.branch_id === item.branch_id));
    if (!group) {
      group = { key: `${key}__${groups.length}`, name: item.name, category: item.category, items: [] };
      groups.push(group);
      candidates.push(group);
      byKey.set(key, candidates);
    }
    group.items.push(item);
  }
  return groups;
}

export function findGroupForItem(groups, itemId) {
  if (!itemId) return null;
  return (groups || []).find((g) => g.items.some((i) => i.id === itemId)) || null;
}

// The item currently open uses its live (unsaved) quantities; copies use their saved ones.
const quantitiesOf = (item, currentId, currentQuantities) =>
  item.id === currentId ? (currentQuantities || {}) : (item.color_quantities || {});

/** { color: total } across every branch copy of the group. */
export function groupColorTotals(group, currentId, currentQuantities) {
  const totals = {};
  for (const item of group?.items || []) {
    for (const [color, value] of Object.entries(quantitiesOf(item, currentId, currentQuantities))) {
      const n = Number(value) || 0;
      if (n > 0) totals[color] = (totals[color] || 0) + n;
    }
  }
  return totals;
}

/** { color: [{ branchId, qty }] } — how much each branch needs. */
export function groupColorSplit(group, currentId, currentQuantities) {
  const split = {};
  for (const item of group?.items || []) {
    for (const [color, value] of Object.entries(quantitiesOf(item, currentId, currentQuantities))) {
      const n = Number(value) || 0;
      if (n > 0) (split[color] = split[color] || []).push({ branchId: item.branch_id || "", qty: n });
    }
  }
  return split;
}