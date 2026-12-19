import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Users, Wallet, AlertCircle, Loader2, Briefcase } from "lucide-react";

const fmtNum = (n) => (n == null ? "—" : Number(n || 0).toLocaleString());

export default function ShareLink() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await base44.functions.invoke("getShareLink", { token });
        if (res.data?.error) setError(res.data.error);
        else setData(res.data);
      } catch (e) { setError("Could not load this link"); }
      setLoading(false);
    })();
  }, [token]);

  if (loading) return <div className="flex items-center justify-center min-h-screen bg-slate-50"><Loader2 className="w-7 h-7 animate-spin text-slate-400" /></div>;

  if (error) return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 p-6 text-center">
      <AlertCircle size={48} className="text-red-400 mb-3" />
      <p className="text-lg font-bold text-slate-900 mb-1">{error}</p>
      <p className="text-sm text-slate-500">Please contact the business owner.</p>
    </div>
  );

  const { summary = {}, exposed_fields = [] } = data;

  return (
    <div className="min-h-screen bg-slate-50 p-4">
      <div className="max-w-md mx-auto pt-8">
        <div className="flex items-center gap-2 mb-6 justify-center">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-purple-600 flex items-center justify-center">
            <Briefcase size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">{summary.business_name}</h1>
            <p className="text-xs text-slate-500">{summary.label || "Partnership Summary"}</p>
          </div>
        </div>

        {exposed_fields.includes("capital") && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-3">
            <div className="flex items-center gap-2 mb-1"><Wallet size={15} className="text-slate-400" /><span className="text-xs font-semibold text-slate-500">Total Capital</span></div>
            <p className="text-2xl font-bold text-slate-900 tabular-nums">Rs {fmtNum(summary.total_capital)}</p>
          </div>
        )}

        {exposed_fields.includes("partners") && summary.partners && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-3">
            <div className="flex items-center gap-2 mb-3"><Users size={15} className="text-slate-400" /><span className="text-xs font-semibold text-slate-500">Partners</span></div>
            <div className="space-y-2">
              {summary.partners.map((p, i) => (
                <div key={i} className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-900">{p.name}</span>
                  <div className="text-right">
                    <span className="text-slate-600 tabular-nums">Rs {fmtNum(p.current_capital)}</span>
                    <span className="text-xs text-slate-400 ml-2">{(p.share_pct || 0).toFixed(1)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(exposed_fields.includes("daily_pl") || exposed_fields.includes("monthly_pl") || exposed_fields.includes("pl_pct")) && (
          <div className="grid grid-cols-3 gap-2 mb-3">
            {exposed_fields.includes("daily_pl") && (
              <div className="bg-white rounded-xl border border-slate-200 p-3 text-center">
                <p className="text-[10px] text-slate-400 mb-1">Daily P/L</p>
                <p className={`text-sm font-bold tabular-nums ${summary.daily_pl > 0 ? "text-emerald-600" : summary.daily_pl < 0 ? "text-red-500" : "text-slate-400"}`}>{summary.daily_pl > 0 ? "+" : ""}{fmtNum(summary.daily_pl)}</p>
              </div>
            )}
            {exposed_fields.includes("monthly_pl") && (
              <div className="bg-white rounded-xl border border-slate-200 p-3 text-center">
                <p className="text-[10px] text-slate-400 mb-1">Monthly P/L</p>
                <p className={`text-sm font-bold tabular-nums ${summary.monthly_pl > 0 ? "text-emerald-600" : summary.monthly_pl < 0 ? "text-red-500" : "text-slate-400"}`}>{summary.monthly_pl > 0 ? "+" : ""}{fmtNum(summary.monthly_pl)}</p>
              </div>
            )}
            {exposed_fields.includes("pl_pct") && (
              <div className="bg-white rounded-xl border border-slate-200 p-3 text-center">
                <p className="text-[10px] text-slate-400 mb-1">P/L %</p>
                <p className={`text-sm font-bold tabular-nums ${summary.pl_pct > 0 ? "text-emerald-600" : summary.pl_pct < 0 ? "text-red-500" : "text-slate-400"}`}>{(summary.pl_pct || 0).toFixed(1)}%</p>
              </div>
            )}
          </div>
        )}

        <p className="text-center text-[11px] text-slate-400 mt-6">This summary is shared by {summary.business_name}. Contact the business for details.</p>
      </div>
    </div>
  );
}