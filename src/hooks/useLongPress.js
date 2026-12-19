import { useRef, useCallback } from "react";

// Fires `callback` after a long press (touch & hold or right-click on desktop).
// Any move or release before the delay cancels it, so taps/scrolls are unaffected.
// Tracks whether the callback fired to prevent ghost clicks after long-press.
export function useLongPress(callback, { delay = 450 } = {}) {
  const timer = useRef(null);
  const fired = useRef(false);

  const start = useCallback(() => {
    fired.current = false;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { fired.current = true; callback(); }, delay);
  }, [callback, delay]);

  const clear = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
  }, []);

  return {
    onTouchStart: start,
    onTouchEnd: clear,
    onTouchMove: clear,
    onMouseDown: start,
    onMouseUp: clear,
    onMouseLeave: clear,
    onContextMenu: (e) => { e.preventDefault(); callback(); },
    onClick: (e) => { if (fired.current) { e.preventDefault(); e.stopPropagation(); fired.current = false; } },
  };
}