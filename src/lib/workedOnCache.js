const WORKED_ON_KEY = "stockMaster_worked_on";

export function getWorkedOnSet() {
  try {
    const arr = JSON.parse(localStorage.getItem(WORKED_ON_KEY) || "[]");
    return new Set(arr);
  } catch (e) {
    return new Set();
  }
}

export function markWorkedOn(itemId) {
  if (!itemId) return;
  try {
    const set = getWorkedOnSet();
    set.add(itemId);
    localStorage.setItem(WORKED_ON_KEY, JSON.stringify([...set]));
  } catch (e) {}
}

export function clearWorkedOn() {
  try {
    localStorage.removeItem(WORKED_ON_KEY);
  } catch (e) {}
}