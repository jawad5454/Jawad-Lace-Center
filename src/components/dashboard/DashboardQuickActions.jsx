import { Receipt } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { trackEvent } from "@/lib/analytics";

const VIEW_KEY = "stockmaster_default_view";

export function getDefaultViewMode() {
  try { return localStorage.getItem(VIEW_KEY) || "card"; } catch { return "card"; }
}
export function setDefaultViewMode(mode) {
  try { localStorage.setItem(VIEW_KEY, mode); } catch {}
}

export default function DashboardQuickActions({ items }) {
  const navigate = useNavigate();
  return (
    <div className="mb-6">
      <button onClick={() => { trackEvent("generate_bill"); navigate("/bill"); }}
        className="w-full btn-cta rounded-2xl p-4 flex items-center justify-center gap-2 active:scale-[0.97] press">
        <Receipt size={20} />
        <p className="font-bold text-sm">Create Invoice</p>
      </button>
    </div>
  );
}