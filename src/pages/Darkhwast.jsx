import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import BackButton from "@/components/BackButton";
import { ArrowRight, FileText, Plus, Search } from "lucide-react";
import { db } from "@/lib/offlineDb";
import { useToast } from "@/components/ui/use-toast";
import { STATUSES } from "@/lib/darkhwast/matterTypes";
import DarkhwastCard from "@/components/darkhwast/DarkhwastCard";

export default function Darkhwast() {
  const { toast } = useToast();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    let cancelled = false;
    db.Darkhwast.list("-created_date", 300)
      .then((list) => { if (!cancelled) setRecords(Array.isArray(list) ? list : []); })
      .catch(() => { if (!cancelled) toast({ title: "Records load nahi ho sake", variant: "destructive" }); })
      .finally(() => { if (!cancelled) setLoading(false); });

    const unsub = db.Darkhwast.subscribe((event) => {
      if (event.type === "create") setRecords((prev) => [event.data, ...prev]);
      if (event.type === "update") setRecords((prev) => prev.map((r) => (r.id === event.data.id ? { ...r, ...event.data } : r)));
      if (event.type === "delete") setRecords((prev) => prev.filter((r) => r.id !== event.data.id));
    });
    return () => { cancelled = true; unsub(); };
  }, []);

  const filtered = useMemo(() => {
    let list = records;
    if (status !== "all") list = list.filter((r) => (r.status || "draft") === status);
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter((r) =>
        [r.title, r.matter_label, r.authority, r.applicant_name].some((v) => String(v || "").toLowerCase().includes(q))
      );
    }
    return list;
  }, [records, status, query]);

  return (
    <div className="pb-4">
      <div className="flex items-center justify-between mb-1 gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <BackButton className="p-2 rounded-lg bg-muted text-foreground shrink-0" />
          <h2 className="font-heading text-xl font-bold text-foreground truncate">Darkhwast · درخواست</h2>
        </div>
        <Link to="/darkhwast/new" className="flex items-center gap-1 bg-primary text-primary-foreground rounded-lg px-3 py-2 text-sm font-medium active:scale-95 transition-transform shrink-0">
          <Plus size={16} /> Nayi
        </Link>
      </div>
      <p className="text-[11px] text-muted-foreground mb-3 pl-1">
        Kisi bhi maamle ki darkhwast banayein, print karein aur record mehfooz rakhein.
      </p>

      <div className="flex gap-1.5 mb-2 overflow-x-auto no-scrollbar pb-1">
        <button
          onClick={() => setStatus("all")}
          className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${status === "all" ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground"}`}
        >
          Sab ({records.length})
        </button>
        {STATUSES.map((s) => (
          <button
            key={s.key}
            onClick={() => setStatus(s.key)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${status === s.key ? "bg-primary text-primary-foreground" : "bg-card border border-border text-muted-foreground"}`}
          >
            {s.label} · {s.urdu}
          </button>
        ))}
      </div>

      <div className="relative mb-3">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Title, daftar ya naam se talash karein…"
          className="w-full border border-border bg-card rounded-xl pl-9 pr-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-7 h-7 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-8 text-center">
          <FileText size={34} className="text-muted-foreground/40 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">
            {records.length === 0 ? "Abhi koi darkhwast mehfooz nahi — \"Nayi\" dabayein." : "Is filter mein kuch nahi mila."}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((r) => <DarkhwastCard key={r.id} record={r} />)}
        </div>
      )}
    </div>
  );
}