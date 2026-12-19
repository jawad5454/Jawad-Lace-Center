import { useRef } from "react";

export function useSwipe({ onSwipeLeft, onSwipeRight, threshold = 120 }) {
  const startX = useRef(null);
  const startY = useRef(null);
  const startTime = useRef(null);
  const locked = useRef(false);
  const movedRef = useRef(false);

  return {
    onTouchStart: (e) => {
      const t = e.touches[0];
      startX.current = t.clientX;
      startY.current = t.clientY;
      startTime.current = Date.now();
      locked.current = false;
      movedRef.current = false;
    },
    onTouchMove: (e) => {
      if (startX.current == null || locked.current) return;
      movedRef.current = true;
      const t = e.touches[0];
      const dy = t.clientY - startY.current;
      const dx = t.clientX - startX.current;
      const absDy = Math.abs(dy);
      const absDx = Math.abs(dx);
      // If vertical movement is significant at all, this is a scroll — lock out swipe
      if (absDy > 10 && absDy >= absDx) {
        locked.current = true;
      }
    },
    onTouchEnd: (e) => {
      if (startX.current == null) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - startX.current;
      const dy = t.clientY - startY.current;
      const dt = Date.now() - (startTime.current || 0);
      startX.current = null;
      startY.current = null;
      startTime.current = null;

      // Locked out (vertical scroll), too slow (drag), or no real movement → ignore
      if (locked.current) return;
      if (dt > 500) return;
      if (!movedRef.current) return;

      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      // Must be clearly horizontal: past threshold AND horizontal >> vertical
      if (absDx > threshold && absDx > absDy * 3) {
        if (dx > 0) onSwipeRight?.();
        else onSwipeLeft?.();
      }
    },
  };
}