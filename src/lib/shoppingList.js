const FOUND_KEY = "stockmaster_shopping_found";

export function getFound() {
  try { return JSON.parse(localStorage.getItem(FOUND_KEY) || "{}"); } catch { return {}; }
}
export function isFound(key) {
  return !!getFound()[key];
}
export function toggleFound(key) {
  const cur = getFound();
  if (cur[key]) delete cur[key]; else cur[key] = Date.now();
  try { localStorage.setItem(FOUND_KEY, JSON.stringify(cur)); } catch {}
}
export function resetFound() {
  try { localStorage.removeItem(FOUND_KEY); } catch {}
}