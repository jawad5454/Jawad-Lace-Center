import { useRef, useCallback } from "react";

export function useDoubleTap(onDoubleTap, threshold = 300) {
  const lastTap = useRef(0);
  return useCallback((e) => {
    const now = Date.now();
    if (now - lastTap.current < threshold) {
      onDoubleTap?.(e);
      lastTap.current = 0;
    } else {
      lastTap.current = now;
    }
  }, [onDoubleTap, threshold]);
}