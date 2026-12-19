import { base44 } from "@/api/base44Client";

/**
 * Branch sync utilities.
 * Branch No 1 is the "master" — structural changes there propagate to all
 * other branches. Only color_quantities / total_quantity / total_amount are
 * kept separate per branch.
 */

/**
 * Fields that define an item's structure (propagated from master to copies).
 * Quantity fields are intentionally excluded.
 */
const STRUCTURAL_FIELDS = [
  "name", "category", "price", "retail_price", "wholesale_price",
  "bg_color", "custom_colors", "removed_colors",
  "color_bg_colors", "color_text_colors", "color_limits", "color_steps",
  "image_url", "scan_profile", "color_markers", "color_signatures",
  "sort_order", "priority",
];

/**
 * Extract only structural fields from an item object.
 */
export function extractStructuralFields(item) {
  const result = {};
  for (const f of STRUCTURAL_FIELDS) {
    if (item[f] !== undefined) result[f] = item[f];
  }
  return result;
}

/**
 * Propagate structural fields from a master item to all its copies on
 * other branches (matched by master_item_id).
 */
export async function propagateItemToBranches(masterItemId, structuralFields) {
  if (!masterItemId) return;
  try {
    const rawCopies = await base44.entities.StockItem.filter({ master_item_id: masterItemId }, "-created_date", 500);
    const copies = Array.isArray(rawCopies) ? rawCopies : (rawCopies && rawCopies.items) || [];
    if (copies.length === 0) return;
    const updates = copies.map((c) => ({ id: c.id, ...structuralFields }));
    for (let i = 0; i < updates.length; i += 100) {
      await base44.entities.StockItem.bulkUpdate(updates.slice(i, i + 100));
    }
  } catch (e) {}
}

/**
 * Propagate a color background/text color change to ALL items in the same
 * category across ALL branches.
 */
export async function propagateColorBgToCategory(category, colorName, field, value) {
  if (!category || !colorName) return;
  try {
    const rawItems = await base44.entities.StockItem.filter({ category }, "-created_date", 500);
    const items = Array.isArray(rawItems) ? rawItems : (rawItems && rawItems.items) || [];
    const updates = items.map((it) => {
      const current = it[field] || {};
      const next = { ...current };
      if (value) next[colorName] = value;
      else delete next[colorName];
      return { id: it.id, [field]: next };
    });
    for (let i = 0; i < updates.length; i += 100) {
      await base44.entities.StockItem.bulkUpdate(updates.slice(i, i + 100));
    }
  } catch (e) {}
}

/**
 * Propagate a color rename to ALL items in the same category across ALL
 * branches. Renames the key in every color map (quantities, limits, bg, text,
 * steps, markers, signatures) and updates custom_colors / removed_colors.
 */
export async function propagateColorRenameToCategory(category, oldName, newName) {
  if (!category || !oldName || !newName || oldName === newName) return;
  try {
    const items = await base44.entities.StockItem.filter({ category }, "-created_date", 500);
    const rename = (obj) => {
      if (!(oldName in obj)) return obj;
      const n = {};
      for (const [k, v] of Object.entries(obj)) { n[k === oldName ? newName : k] = v; }
      return n;
    };
    const updates = items.map((it) => ({
      id: it.id,
      color_quantities: rename(it.color_quantities || {}),
      color_limits: rename(it.color_limits || {}),
      color_bg_colors: rename(it.color_bg_colors || {}),
      color_text_colors: rename(it.color_text_colors || {}),
      color_steps: rename(it.color_steps || {}),
      color_markers: rename(it.color_markers || {}),
      color_signatures: rename(it.color_signatures || {}),
      custom_colors: (it.custom_colors || []).map((c) => (c === oldName ? newName : c)),
      removed_colors: (it.removed_colors || []).map((c) => (c === oldName ? newName : c)),
    }));
    for (let i = 0; i < updates.length; i += 100) {
      await base44.entities.StockItem.bulkUpdate(updates.slice(i, i + 100));
    }
  } catch (e) {}
}

/**
 * Propagate adding a color to ALL items in the same category across ALL
 * branches (adds to custom_colors, removes from removed_colors).
 */
export async function propagateColorAddToCategory(category, colorName) {
  if (!category || !colorName) return;
  try {
    const items = await base44.entities.StockItem.filter({ category }, "-created_date", 500);
    const updates = items.map((it) => ({
      id: it.id,
      custom_colors: [...new Set([...(it.custom_colors || []), colorName])],
      removed_colors: (it.removed_colors || []).filter((c) => c !== colorName),
    }));
    for (let i = 0; i < updates.length; i += 100) {
      await base44.entities.StockItem.bulkUpdate(updates.slice(i, i + 100));
    }
  } catch (e) {}
}

/**
 * Propagate removing a color to ALL items in the same category across ALL
 * branches (removes from all color maps, adds to removed_colors).
 */
export async function propagateColorRemoveToCategory(category, colorName) {
  if (!category || !colorName) return;
  try {
    const items = await base44.entities.StockItem.filter({ category }, "-created_date", 500);
    const fo = (obj) => { const n = { ...obj }; delete n[colorName]; return n; };
    const updates = items.map((it) => ({
      id: it.id,
      color_quantities: fo(it.color_quantities || {}),
      color_limits: fo(it.color_limits || {}),
      color_bg_colors: fo(it.color_bg_colors || {}),
      color_text_colors: fo(it.color_text_colors || {}),
      color_steps: fo(it.color_steps || {}),
      color_markers: fo(it.color_markers || {}),
      color_signatures: fo(it.color_signatures || {}),
      custom_colors: (it.custom_colors || []).filter((c) => c !== colorName),
      removed_colors: [...new Set([...(it.removed_colors || []), colorName])],
    }));
    for (let i = 0; i < updates.length; i += 100) {
      await base44.entities.StockItem.bulkUpdate(updates.slice(i, i + 100));
    }
  } catch (e) {}
}