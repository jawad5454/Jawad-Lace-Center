// App-wide custom key mapper.
// Stores user-assigned physical-key → action mappings in localStorage and
// exposes the supported action catalogue. Mappings are applied globally by
// GlobalKeyMapper; they never fire while typing in a text field (unless an
// action is marked textSafe) so normal data entry is never intercepted.

const STORAGE_KEY = "app_key_map_v1";

// Each action: id, label, urdu, and whether it may fire while a text field is
// focused. Non-textSafe actions are suppressed while typing.
export const KEY_ACTIONS = [
  { id: "back", label: "Back", urdu: "واپس", textSafe: false },
  { id: "home", label: "Go to Dashboard", urdu: "ڈیش بورڈ", textSafe: false },
  { id: "scrollDown", label: "Scroll down", urdu: "نیچے سکرول", textSafe: true },
  { id: "scrollUp", label: "Scroll up", urdu: "اوپر سکرول", textSafe: true },
  { id: "increase", label: "Increase value (+1)", urdu: "بڑھائیں", textSafe: false },
  { id: "decrease", label: "Decrease value (-1)", urdu: "گھٹائیں", textSafe: false },
  { id: "confirm", label: "Confirm / submit", urdu: "تصدیق", textSafe: false },
  { id: "focusSearch", label: "Focus name / search", urdu: "نام / تلاش", textSafe: false },
];

// No keys mapped by default — the user assigns their own. Reset clears all.
export const DEFAULT_KEY_MAP = {};

export function loadKeyMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_KEY_MAP };
    const p = JSON.parse(raw);
    return p && typeof p === "object" ? p : { ...DEFAULT_KEY_MAP };
  } catch {
    return { ...DEFAULT_KEY_MAP };
  }
}

export function saveKeyMap(map) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(map || {})); } catch {}
}

export function resetKeyMap() {
  saveKeyMap({ ...DEFAULT_KEY_MAP });
}

// Stable, human-readable id for a key event (used both when capturing and when
// matching at runtime, so they stay consistent). Examples: "Enter",
// "Numpad1", "NumpadAdd", "F2", "ArrowDown", "A", "5", "Space".
export function describeKey(e) {
  const k = e.key;
  if (!k) return "";
  if (e.code && /^Numpad/.test(e.code)) return e.code; // Numpad1, NumpadAdd, ...
  if (e.code && /^F\d+$/.test(e.code)) return e.code; // F1..F24
  if (k === " " || k === "Spacebar") return "Space";
  if (k === "ArrowUp" || k === "ArrowDown" || k === "ArrowLeft" || k === "ArrowRight") return k;
  if (["Enter", "Escape", "Backspace", "Tab", "Home", "End", "PageUp", "PageDown", "Insert", "Delete"].includes(k)) return k;
  if (k.length === 1) return k.toUpperCase();
  return k;
}

export function isTypingTarget(el) {
  const tag = (el?.tagName || "").toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || !!el?.isContentEditable;
}