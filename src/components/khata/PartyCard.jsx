import { Link } from "react-router-dom";
import { computePartyBalance, partyTypeMeta, lastActivityDate, fmtRs } from "@/lib/khataHelpers";
import { ChevronLeft } from "lucide-react";

export default function PartyCard({ party, entries }) {
  const meta = partyTypeMeta(party.type);
  const balance = computePartyBalance(party, entries);
  const last = lastActivityDate(party, entries);
  const owesYou = balance > 0;

  return (
    <Link to={`/khata/${party.id}`} className="block bg-white rounded-2xl border border-slate-200 p-3.5 active:scale-[0.98] transition-transform">
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: meta.color }}>
          {party.name.charAt(0).toUpperCase()}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-sm font-semibold text-slate-900 truncate">{party.name}</p>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style={{ backgroundColor: meta.color + "1a", color: meta.color }}>{meta.labelUr}</span>
          </div>
          <p className="text-[11px] text-slate-400">{last ? `Last: ${last}` : "No activity yet"}</p>
        </div>
        <div className="text-left">
          <p className={`text-sm font-bold tabular-nums ${owesYou ? "text-emerald-600" : balance < 0 ? "text-red-500" : "text-slate-400"}`}>
            {fmtRs(Math.abs(balance))}
          </p>
          <p className="text-[10px] text-slate-400">{owesYou ? "وصول" : balance < 0 ? "ادائیگی" : "صاف"}</p>
        </div>
        <ChevronLeft size={16} className="text-slate-300 shrink-0" />
      </div>
    </Link>
  );
}