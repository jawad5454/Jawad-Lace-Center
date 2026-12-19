import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import BackButton from "@/components/BackButton";
import { base44 } from "@/api/base44Client";
import { ArrowRight, Search, History as HistoryIcon, Loader2, ChevronRight, Package, Receipt, Users, Wallet, ShoppingBag, FileText, RotateCcw } from "lucide-react";
import ActivityList from "@/components/history/ActivityList";

const fmt = (n) => (n == null ? "" : Number(n || 0).toLocaleString());
const dateKey = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  if (isNaN(dt)) return "";
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
const fmtDate = (d) => {
  const k = dateKey(d);
  if (!k) return "";
  const [y, m, day] = k.split("-").map(Number);
  const dt = new Date(y, m - 1, day);
  const dayName = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dt.getDay()];
  const monthName = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1];
  return `${dayName}, ${day} ${monthName} ${y}`;
};

// Har record type ka config: kaise load ho, kaise dikhe, kahan jaye
const SOURCES = [
  {
    key: "activity", label: "Activity · سرگرمی", icon: RotateCcw, entity: "ActivityLog",
    title: (r) => r.summary || `${r.action} ${r.entity_type}`, sub: (r) => `${r.action} · ${r.entity_type}`,
    amount: () => null, date: (r) => r.created_date,
    link: () => null,
  },
  {
    key: "order", label: "Orders · آرڈر", icon: ShoppingBag, entity: "Order",
    title: (r) => r.customer_name || "Order", sub: (r) => r.status || "",
    amount: (r) => r.total, date: (r) => r.date || r.created_date,
    link: (r) => `/orders/${r.id}`,
  },
  {
    key: "purchase", label: "Purchases · خرید", icon: Receipt, entity: "PurchaseEntry",
    title: (r) => r.item_name || "Item", sub: (r) => r.color || "",
    amount: (r) => r.total_amount, date: (r) => r.created_date,
    link: () => null,
  },
  {
    key: "khata", label: "Khata · کھاتہ", icon: Users, entity: "KhataEntry",
    title: (r) => r.party_name || "Party", sub: (r) => (r.type === "give" ? " Udhaar" : " Wasool"),
    amount: (r) => r.amount, date: (r) => r.date,
    link: (r) => (r.party_id ? `/khata/${r.party_id}` : null),
  },
  {
    key: "hisab", label: "Hisab · حساب", icon: Wallet, entity: "HisabTransaction",
    title: (r) => r.type === "transfer" ? `${r.from_account_name || ""} → ${r.to_account_name || ""}` : (r.type === "income" ? r.to_account_name : r.from_account_name),
    sub: (r) => r.type || "", amount: (r) => r.amount, date: (r) => r.date,
    link: () => "/hisab",
  },
  {
    key: "darkhwast", label: "Darkhwast · درخواست", icon: FileText, entity: "Darkhwast",
    title: (r) => r.title || "Darkhwast", sub: (r) => r.matter_label || "",
    amount: () => null, date: (r) => r.created_date,
    link: (r) => `/darkhwast/${r.id}`,
  },
  {
    key: "stock", label: "Stock · اسٹاک", icon: Package, entity: "StockItem",
    title: (r) => r.name || "Item", sub: (r) => r.category || "",
    amount: (r) => r.total_amount, date: (r) => r.created_date,
    link: (r) => `/item/${r.id}`,
  },
];

const SORT_FIELD = { activity: "-created_date", order: "-date", purchase: "-created_date", khata: "-date", hisab: "-date", darkhwast: "-created_date", stock: "-created_date" };

export default function History() {
  const [active, setActive] = useState("all");
  const [search, setSearch] = useState("");
  const [records, setRecords] = useState([]);
  const [refreshToggle, setRefreshToggle] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [cursor, setCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);

  const activeSources = active === "all" ? SOURCES : SOURCES.filter((s) => s.key === active);

  const loadPage = async (src, cur) => {
    const sort = SORT_FIELD[src.key];
    const res = await base44.entities[src.entity].list({ sort, limit: 50, cursor: cur });
    return (res.items || res).map((r) => ({ ...r, __type: src.key }));
  };

  const fetchInitial = async () => {
    setLoading(true);
    try {
      let all = [];
      if (active === "all") {
        const batches = await Promise.all(SOURCES.filter((s) => s.key !== "activity").map((s) => loadPage(s, null).catch(() => [])));
        all = batches.flat();
      } else {
        all = await loadPage(activeSources[0], null);
        const src = activeSources[0];
        const res = await base44.entities[src.entity].list({ sort: SORT_FIELD[src.key], limit: 50 });
        setHasMore(!!res.has_more);
        setCursor(res.next_cursor || null);
      }
      all.sort((a, b) => new Date(b.date || b.created_date || 0) - new Date(a.date || a.created_date || 0));
      setRecords(all);
      if (active === "all") { setHasMore(false); setCursor(null); }
    } catch (e) {
      setRecords([]);
    }
    setLoading(false);
  };

  useEffect(() => { fetchInitial(); }, [active, refreshToggle]);

  const loadMore = async () => {
    if (active === "all" || !hasMore || loadingMore) return;
    const src = activeSources[0];
    setLoadingMore(true);
    try {
      const res = await base44.entities[src.entity].list({ sort: SORT_FIELD[src.key], limit: 50, cursor });
      const more = (res.items || res).map((r) => ({ ...r, __type: src.key }));
      setRecords((prev) => [...prev, ...more]);
      setCursor(res.next_cursor || null);
      setHasMore(!!res.has_more);
    } catch (e) {}
    setLoadingMore(false);
  };

  const q = search.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!q) return records;
    return records.filter((r) => {
      const src = SOURCES.find((s) => s.key === r.__type);
      if (!src) return false;
      return [src.title(r), src.sub(r)].filter(Boolean).some((t) => String(t).toLowerCase().includes(q));
    });
  }, [records, q]);

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <BackButton className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200 shrink-0" />
        <h2 className="text-xl font-bold font-heading text-slate-900 flex items-center gap-2"><HistoryIcon size={20} /> History · تاریخ</h2>
      </div>

      <div className="relative mb-3">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="تلاش کریں — نام، گاہک، آئٹم..."
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className="w-full bg-white border border-slate-200 rounded-xl py-2.5 pl-9 pr-3 text-sm focus:outline-none focus:border-slate-900"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3 no-scrollbar">
        {[{ key: "all", label: "All · سب" }, ...SOURCES].map((s) => (
          <button key={s.key} onClick={() => setActive(s.key)}
            className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${active === s.key ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>
            {s.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16"><Loader2 size={24} className="animate-spin text-slate-400" /></div>
      ) : active === "activity" ? (
        <ActivityList activities={filtered} onChanged={() => setRefreshToggle((t) => t + 1)} />
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <HistoryIcon size={40} className="mx-auto mb-2 text-slate-300" />
          <p className="text-sm">{q ? "کوئی ریکارڈ نہیں ملا" : "ابھی کوئی ریکارڈ نہیں"}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => {
            const src = SOURCES.find((s) => s.key === r.__type);
            if (!src) return null;
            const Icon = src.icon;
            const link = src.link(r);
            const amt = src.amount(r);
            const d = src.date(r);
            const inner = (
              <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl p-3 active:bg-slate-50 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0"><Icon size={18} /></div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{src.title(r)}</p>
                  <p className="text-xs text-slate-400 truncate">{src.sub(r)}{d ? ` · ${fmtDate(d)}` : ""}</p>
                </div>
                {amt != null && amt !== "" && <p className="text-sm font-bold tabular-nums text-slate-700 shrink-0" dir="ltr">Rs {fmt(amt)}</p>}
                {link && <ChevronRight size={16} className="text-slate-300 shrink-0" />}
              </div>
            );
            return link ? (
              <Link key={r.__type + r.id} to={link}>{inner}</Link>
            ) : (
              <div key={r.__type + r.id}>{inner}</div>
            );
          })}
          {hasMore && active !== "all" && (
            <button onClick={loadMore} disabled={loadingMore} className="w-full flex items-center justify-center gap-2 text-slate-600 bg-white border border-slate-200 rounded-xl py-2.5 text-sm font-medium active:scale-[0.98]">
              {loadingMore ? <Loader2 size={16} className="animate-spin" /> : <ChevronRight size={16} />} مزید لوڈ کریں
            </button>
          )}
        </div>
      )}
    </div>
  );
}