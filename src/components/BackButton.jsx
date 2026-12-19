import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

/**
 * Unified back button for all page headers.
 *
 * Pops the in-app back stack so the on-screen back button and the hardware /
 * gesture back always agree. Falls back to the home route only when there is
 * no previous entry (e.g. the screen was opened via a deep link), keeping the
 * back stack predictable instead of always jumping to the dashboard.
 */
export default function BackButton({ className = "", size = 18 }) {
  const navigate = useNavigate();

  const handleBack = () => {
    const idx = window.history.state && typeof window.history.state.idx === "number" ? window.history.state.idx : 0;
    if (idx > 0) navigate(-1);
    else navigate("/");
  };

  return (
    <button type="button" onClick={handleBack} className={className} aria-label="Back">
      <ArrowRight size={size} />
    </button>
  );
}