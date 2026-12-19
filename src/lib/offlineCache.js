const CACHE_KEY = "stockMaster_items_cache";
const DIRTY_KEY = "stockMaster_dirty_items";
const FAIL_KEY = "stockMaster_dirty_fail_counts";
const MAX_SYNC_RETRIES = 3;

function getCacheMap() {
  try {
    const data = localStorage.getItem(CACHE_KEY);
    return data ? JSON.parse(data) : {};
  } catch (e) {
    return {};
  }
}

function saveCacheMap(map) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(map));
  } catch (e) {}
}

function getDirtySet() {
  try {
    const arr = JSON.parse(localStorage.getItem(DIRTY_KEY) || "[]");
    return new Set(arr);
  } catch (e) {
    return new Set();
  }
}

export function cacheItems(items) {
  if (!items || !items.length) return;
  const map = getCacheMap();
  const dirty = getDirtySet();
  items.forEach((item) => {
    if (item && item.id && !dirty.has(item.id)) {
      map[item.id] = item;
    }
  });
  saveCacheMap(map);
}

export function getCachedItems() {
  return Object.values(getCacheMap());
}

export function getCachedItem(id) {
  return getCacheMap()[id] || null;
}

export function getCachedItemsByCategory(category) {
  if (!category) return [];
  return Object.values(getCacheMap()).filter((i) => i.category === category);
}

const CAT_CACHE_KEY = "stockMaster_categories_cache";
let catCacheTime = 0;
const CAT_TTL = 60000;

export function getCachedCategories() {
  try {
    const raw = localStorage.getItem(CAT_CACHE_KEY);
    if (!raw) return null;
    const { data, ts } = JSON.parse(raw);
    if (Date.now() - ts > CAT_TTL) return null;
    return data;
  } catch (e) { return null; }
}

export function cacheCategories(data) {
  try {
    localStorage.setItem(CAT_CACHE_KEY, JSON.stringify({ data, ts: Date.now() }));
    catCacheTime = Date.now();
  } catch (e) {}
}

export function updateCachedItem(id, updates) {
  const map = getCacheMap();
  if (map[id]) {
    map[id] = { ...map[id], ...updates };
    saveCacheMap(map);
  }
}

export function markDirty(id) {
  try {
    const arr = JSON.parse(localStorage.getItem(DIRTY_KEY) || "[]");
    if (!arr.includes(id)) arr.push(id);
    localStorage.setItem(DIRTY_KEY, JSON.stringify(arr));
  } catch (e) {}
}

export function clearDirty(id) {
  try {
    const arr = JSON.parse(localStorage.getItem(DIRTY_KEY) || "[]");
    localStorage.setItem(DIRTY_KEY, JSON.stringify(arr.filter((d) => d !== id)));
    const fails = JSON.parse(localStorage.getItem(FAIL_KEY) || "{}");
    delete fails[id];
    localStorage.setItem(FAIL_KEY, JSON.stringify(fails));
  } catch (e) {}
}

function bumpFailCount(id) {
  try {
    const fails = JSON.parse(localStorage.getItem(FAIL_KEY) || "{}");
    fails[id] = (fails[id] || 0) + 1;
    localStorage.setItem(FAIL_KEY, JSON.stringify(fails));
    return fails[id];
  } catch (e) {
    return MAX_SYNC_RETRIES;
  }
}

export function isDirty(id) {
  return getDirtySet().has(id);
}

export function getDirtyIds() {
  return Array.from(getDirtySet());
}

export async function syncDirtyItems() {
  const ids = getDirtyIds();
  if (ids.length === 0) return { synced: 0, remaining: 0 };
  const { base44 } = await import("@/api/base44Client");
  const map = getCacheMap();

  const buildUpdate = (item) => ({
    color_quantities: item.color_quantities,
    color_limits: item.color_limits,
    color_bg_colors: item.color_bg_colors,
    color_text_colors: item.color_text_colors,
    total_quantity: item.total_quantity,
    total_amount: item.total_amount,
    custom_colors: item.custom_colors,
    image_url: item.image_url,
    removed_colors: item.removed_colors,
    color_markers: item.color_markers,
    color_steps: item.color_steps,
    scan_profile: item.scan_profile,
  });

  // Try bulk first
  const updates = ids.map((id) => {
    const item = map[id];
    if (!item) { clearDirty(id); return null; }
    return { id, ...buildUpdate(item) };
  }).filter(Boolean);
  if (updates.length === 0) return { synced: 0, remaining: 0 };

  try {
    await base44.entities.StockItem.bulkUpdate(updates);
    updates.forEach((u) => clearDirty(u.id));
    return { synced: updates.length, remaining: 0 };
  } catch (e) {
    // Bulk failed — try each item individually so one bad item doesn't block the rest
    let synced = 0;
    for (const u of updates) {
      try {
        await base44.entities.StockItem.update(u.id, buildUpdate(map[u.id]));
        clearDirty(u.id);
        synced++;
      } catch (err) {
        // Give up on items that repeatedly fail (e.g. deleted / stale ids)
        // so the sync banner doesn't stay stuck on every page forever.
        if (bumpFailCount(u.id) >= MAX_SYNC_RETRIES) clearDirty(u.id);
      }
    }
    return { synced, remaining: getDirtyIds().length };
  }
}