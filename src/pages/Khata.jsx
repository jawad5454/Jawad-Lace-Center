import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import BackButton from "@/components/BackButton";
import { db } from "@/lib/offlineDb";
import { ArrowRight, Plus, Users, TrendingUp, TrendingDown } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { computePartyBalance, khataTotals, partyTypeMeta, fmtRs } from "@/lib/khataHelpers";
import PartyCard from "@/components/khata/PartyCard";
import AddPartyDialog from "@/components/khata/AddPartyDialog";
import { StaggerContainer, StaggerItem } from "@/components/ui/motion";

const FILTERS = [
  { value: "all", label: "All", ur: "تمام" },
  { value: "customer", label: "Customers", ur: "کسٹمر" },
  { value: "supplier", label: "Suppliers", ur: "سپلائر" },
  { value: "other", label: "Other", ur: "دیگر" },
];

export default function Khata() {
  const { toast } = useToast();
  const [parties, setParties] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [p, e] = await Promise.all([
          db.KhataParty.list("-created_date", 500),
          db.KhataEntry.list("-date", 2000),
        ]);
        setParties(p); setEntries(e);
      } catch (err) { toast({ title: "Could not load khata", variant: "destructive" }); }
      setLoading(false);
    })();
    const unsub1 = db.KhataParty.subscribe((ev) => {
      if (ev.type === "create") setParties((prev) => [ev.data, ...prev]);
      if (ev.type === "delete") setParties((prev) => prev.filter((x) => x.id !== ev.data.id));
      if (ev.type === "update") setParties((prev) => prev.map((x) => x.id === ev.data.id ? ev.data : x));
    });
    const unsub2 = db.KhataEntry.subscribe((ev) => {
      if (ev.type === "create") setEntries((prev) => [ev.data, ...prev]);
      if (ev.type === "delete") setEntries((prev) => prev.filter((x) => x.id !== ev.data.id));
    });
    return () => { unsub1(); unsub2(); };
  }, []);

  const totals = useMemo(() => khataTotals(parties, entries), [parties, entries]);

  const filtered = useMemo(() => {
    let list = parties;
    if (filter !== "all") list = list.filter((p) => p.type === filter);
    if (query.trim()) list = list.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));
    return list.sort((a, b) => Math.abs(computePartyBalance(b, entries)) - Math.abs(computePartyBalance(a, entries)));
  }, [parties, filter, query, entries]);

  if (loading) return (<div className="flex items-center justify-center h-64"><div className="w-7 h-7 border-3 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <BackButton className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200 shrink-0" />
          <h2 className="text-xl font-bold font-heading text-slate-900 truncate">Khata · کھاتہ</h2>
        </div>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-1 bg-slate-900 text-white rounded-lg px-3 py-2 text-sm font-medium active:scale-95 transition-transform">
          <Plus size={16} /> Party
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-2.5 mb-4">
        <div className="bg-emerald-50 rounded-2xl p-4 border border-emerald-100">
          <div className="flex items-center gap-1.5 mb-1"><TrendingUp size={15} className="text-emerald-600" /><span className="text-xs text-emerald-700 font-medium">Dain · وصول</span></div>
          <p className="text-xl font-bold text-emerald-700 tabular-nums">{fmtRs(totals.dain)}</p>
          <p className="text-[10px] text-emerald-600 mt-0.5">parties owe you</p>
        </div>
        <div className="bg-red-50 rounded-2xl p-4 border border-red-100">
          <div className="flex items-center gap-1.5 mb-1"><TrendingDown size={15} className="text-red-500" /><span className="text-xs text-red-600 font-medium">Udhaar · ادھار</span></div>
          <p className="text-xl font-bold text-red-600 tabular-nums">{fmtRs(totals.udhaar)}</p>
          <p className="text-[10px] text-red-500 mt-0.5">you owe parties</p>
        </div>
      </div>

      {/* Filters + search */}
      <div className="flex gap-1 mb-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button key={f.value} onClick={() => setFilter(f.value)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${filter === f.value ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>
            {f.label} · {f.ur}
          </button>
        ))}
      </div>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search party name…" className="w-full mb-3 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-slate-900" />

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
          <Users size={36} className="text-slate-300 mx-auto mb-2" />
          <p className="text-slate-500 text-sm">{parties.length === 0 ? "No parties yet — tap \"Party\" to add." : "No parties match this filter."}</p>
        </div>
      ) : (
        <StaggerContainer className="space-y-2">
          {filtered.map((p) => <StaggerItem key={p.id} className="cv-auto"><PartyCard party={p} entries={entries} /></StaggerItem>)}
        </StaggerContainer>
      )}

      <AddPartyDialog open={showAdd} onOpenChange={setShowAdd} onSaved={(p) => setParties((prev) => [p, ...prev])} />
    </div>
  );
}