import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { KEY_ACTIONS, loadKeyMap, isTypingTarget, describeKey } from "@/lib/keyMapper";

// Adjust the currently-focused numeric input by delta * step (React-friendly:
// uses the native value setter so onChange fires).
function adjustNumber(delta) {
  const el = document.activeElement;
  if (!el || !el.matches || !el.matches("input")) return;
  const numeric = el.type === "number" || el.inputMode === "numeric" || /^\d+(\.\d+)?$/.test(el.value || "");
  if (!numeric) return;
  const step = Number(el.step) || 1;
  const min = el.min !== "" ? Number(el.min) : 0;
  let v = Number(el.value || 0) || 0;
  v = v + delta * step;
  if (!Number.isNaN(min)) v = Math.max(min, v);
  try {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(el, String(v));
    el.dispatchEvent(new Event("input", { bubbles: true }));
  } catch {}
}

function confirmActive() {
  const el = document.activeElement;
  if (el && el.tagName === "BUTTON" && el.click) { el.click(); return; }
  const primary = document.querySelector('[data-primary="true"]');
  if (primary) primary.click();
}

function focusFirstSearch() {
  const el = document.querySelector(
    'input[type="search"], input[data-role="name-search"], input[placeholder*="Search" i], input[placeholder*="نام"], input[placeholder*="تلاش"], input[placeholder*="آئٹم"]'
  );
  if (el) { try { el.focus(); el.select && el.select(); } catch {} }
}

// App-wide key mapper. Reads the stored map on every keydown (cheap), and when
// a key matches an assigned action — and it's safe to fire — performs it.
export default function GlobalKeyMapper() {
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e) => {
      // Overlays (calculator sheet, dialogs, drawers) manage their own keys.
      if (document.querySelector('[data-state="open"]')) return;
      // Backspace / hardware Back are reserved for the built-in back navigation.
      if (e.key === "Backspace" || e.key === "Back") return;
      const map = loadKeyMap();
      if (!map || Object.keys(map).length === 0) return;
      const label = describeKey(e);
      if (!label) return;
      const actionId = map[label];
      if (!actionId) return;
      const action = KEY_ACTIONS.find((a) => a.id === actionId);
      if (!action) return;
      // Never hijack normal text entry for non-text-safe actions.
      if (isTypingTarget(e.target) && !action.textSafe) return;
      e.preventDefault();
      switch (actionId) {
        case "back": navigate(-1); break;
        case "home": navigate("/"); break;
        case "scrollDown": window.scrollBy({ top: window.innerHeight * 0.8, behavior: "smooth" }); break;
        case "scrollUp": window.scrollBy({ top: -window.innerHeight * 0.8, behavior: "smooth" }); break;
        case "increase": adjustNumber(1); break;
        case "decrease": adjustNumber(-1); break;
        case "confirm": confirmActive(); break;
        case "focusSearch": focusFirstSearch(); break;
        default: break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  return null;
}