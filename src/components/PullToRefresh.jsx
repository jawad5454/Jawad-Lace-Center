import { Loader2 } from "lucide-react";
import { usePullToRefresh } from "@/lib/usePullToRefresh";

// Fixed spinner jo pull ke sath neeche aata hai; refresh hone par spin karta hai.
export default function PullToRefresh({ onRefresh, threshold = 70 }) {
  const { pull, refreshing } = usePullToRefresh(onRefresh, threshold);
  if (pull === 0 && !refreshing) return null;
  return (
    <div
      className="fixed left-1/2 z-50 flex items-center justify-center pointer-events-none transition-transform duration-150"
      style={{ top: "calc(env(safe-area-inset-top) + 0.75rem)", transform: `translate(-50%, ${pull}px)` }}
    >
      <Loader2 size={24} className={`text-primary ${refreshing ? "animate-spin" : ""}`} />
    </div>
  );
}