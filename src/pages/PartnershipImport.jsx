import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronLeft, Upload, FileSpreadsheet, Check, Loader2, AlertTriangle, Database } from "lucide-react";
import * as XLSX from "xlsx";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { dateKey, fmtNum } from "@/lib/partnershipCalc";

const DIRECTION_MAP = {
  income: "income", expense: "expense", "transfer-out": "transfer_out", "transfer_out": "transfer_out",
  "transfer-in": "transfer_in", transfer_in: "transfer_in", "transfer in": "transfer_in", "transfer out": "transfer_out",
};

const mapRow = (r) => {
  const rawDate = r["Date"] || r["date"] || "";
  const dirRaw = String(r["Income/Expense"] || r["Income_Expense"] || "").toLowerCase().trim();
  const direction = DIRECTION_MAP[dirRaw] || (dirRaw.includes("income") ? "income" : dirRaw.includes("expense") ? "expense" : dirRaw.includes("transfer") ? (dirRaw.includes("out") ? "transfer_out" : "transfer_in") : "expense");
  const amt = Number(String(r["PKR"] || r["Amount"] || r["amount"] || 0).replace(/[^0-9.-]/g, "")) || 0;
  return {
    date: String(rawDate),
    date_key: dateKey(rawDate),
    account: String(r["Account"] || ""),
    category: String(r["Category"] || ""),
    subcategory: String(r["Subcategory"] || ""),
    note: String(r["Note"] || ""),
    amount: amt,
    direction,
    tag: String(r["Tag"] || ""),
    description: String(r["Description"] || ""),
    currency: String(r["Currency"] || "PKR"),
    source: "import",
  };
};

export default function PartnershipImport() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [stage, setStage] = useState("pick"); // pick | preview | importing | done
  const [fileName, setFileName] = useState("");
  const [progress, setProgress] = useState({ done: 0, total: 0, batch: 0 });
  const [summary, setSummary] = useState(null);
  const fileRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    setFileName(file.name);
    setStage("preview");
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array", cellDates: true });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(sheet, { defval: "" });
      const mapped = json.map(mapRow).filter((r) => r.date_key && r.amount);
      setRows(mapped);
      const total = mapped.reduce((s, r) => s + r.amount, 0);
      const income = mapped.filter((r) => r.direction === "income").reduce((s, r) => s + r.amount, 0);
      const expense = mapped.filter((r) => r.direction === "expense").reduce((s, r) => s + r.amount, 0);
      const byCat = {};
      mapped.forEach((r) => { byCat[r.category] = (byCat[r.category] || 0) + r.amount; });
      setSummary({ count: mapped.length, income, expense, total: income - expense, byCat: Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 6) });
      if (mapped.length === 0) toast({ title: "No valid rows found", variant: "destructive" });
    } catch (e) {
      toast({ title: "Parse failed", description: String(e.message || e), variant: "destructive" });
      setStage("pick");
    }
  };

  const doImport = async () => {
    setStage("importing");
    setProgress({ done: 0, total: rows.length, batch: 0 });
    const batchId = "imp_" + Date.now();
    const BATCH = 200;
    let done = 0;
    let failed = 0;
    try {
      for (let i = 0; i < rows.length; i += BATCH) {
        const chunk = rows.slice(i, i + BATCH).map((r) => ({ ...r, import_batch_id: batchId }));
        try {
          await base44.entities.PersonalHistoryTx.bulkCreate(chunk);
        } catch (e) {
          failed += chunk.length;
        }
        done += chunk.length;
        setProgress({ done, total: rows.length, batch: Math.floor(i / BATCH) + 1 });
      }
      setStage("done");
      toast({ title: `Imported ${done - failed} of ${rows.length} records`, duration: 2000 });
    } catch (e) {
      toast({ title: "Import error", description: String(e.message || e), variant: "destructive" });
      setStage("preview");
    }
  };

  return (
    <div className="max-w-2xl mx-auto pb-6">
      <div className="flex items-center gap-2 mb-4">
        <Link to="/partnership" className="p-2 rounded-lg bg-card border border-border text-foreground"><ChevronLeft size={18} /></Link>
        <h1 className="text-lg font-bold font-heading text-foreground">Import Personal History</h1>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900/50 px-4 py-3 mb-4 text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed">
        Ye import aapki <span className="font-semibold">personal pre-partnership history</span> (30 Sep 2026 tak) ko alag ledger mein save karta hai.
        Partnership accounts mein kuch automatically transfer nahi hota. 1 Oct 2026 ki opening balance aap business setup mein alag se bharenge.
      </div>

      {stage === "pick" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-2xl border-2 border-dashed border-border bg-card p-10 text-center">
          <FileSpreadsheet size={40} className="text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-foreground font-medium mb-1">Upload Money Manager Excel file</p>
          <p className="text-xs text-muted-foreground mb-4">.xlsx, .xls, .csv supported</p>
          <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-sm font-medium">
            <Upload size={16} /> Choose file
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
        </motion.div>
      )}

      {stage === "preview" && summary && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="rounded-2xl border border-border bg-card p-4 mb-3">
            <div className="flex items-center gap-2 mb-3">
              <Database size={16} className="text-primary" />
              <h3 className="font-heading font-semibold text-foreground text-sm">{fileName}</h3>
              <span className="ml-auto text-xs text-muted-foreground">{summary.count} rows</span>
            </div>
            <div className="grid grid-cols-3 gap-2 mb-3">
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-2.5">
                <p className="text-[10px] uppercase text-emerald-700 dark:text-emerald-400 font-medium">Income</p>
                <p className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums text-sm">{fmtNum(summary.income)}</p>
              </div>
              <div className="rounded-xl bg-red-50 dark:bg-red-950/30 p-2.5">
                <p className="text-[10px] uppercase text-red-700 dark:text-red-400 font-medium">Expense</p>
                <p className="font-bold text-red-700 dark:text-red-400 tabular-nums text-sm">{fmtNum(summary.expense)}</p>
              </div>
              <div className="rounded-xl bg-primary/10 p-2.5">
                <p className="text-[10px] uppercase text-primary font-medium">Net</p>
                <p className="font-bold text-primary tabular-nums text-sm">{fmtNum(summary.total)}</p>
              </div>
            </div>
            <p className="text-[11px] font-semibold text-muted-foreground mb-1.5">Top categories</p>
            <div className="space-y-1">
              {summary.byCat.map(([cat, amt]) => (
                <div key={cat} className="flex justify-between text-[11px]">
                  <span className="text-muted-foreground truncate">{cat || "(uncategorized)"}</span>
                  <span className="tabular-nums text-foreground font-medium">{fmtNum(amt)}</span>
                </div>
              ))}
            </div>
          </div>
          {summary.count > 5000 && (
            <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-900/50 px-3 py-2 mb-3 text-[11px] text-blue-700 dark:text-blue-400">
              <AlertTriangle size={14} className="shrink-0 mt-0.5" />
              <span>{summary.count} records ko batches mein import kiya jayega. Ye kuch minutes le sakta hai. Page band na karein.</span>
            </div>
          )}
          <div className="flex gap-2">
            <button onClick={() => { setStage("pick"); setRows([]); setSummary(null); }} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground">Cancel</button>
            <button onClick={doImport} className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold flex items-center justify-center gap-1.5"><Check size={16} /> Confirm & Import {summary.count} rows</button>
          </div>
        </motion.div>
      )}

      {stage === "importing" && (
        <div className="rounded-2xl border border-border bg-card p-6 text-center">
          <Loader2 size={32} className="animate-spin text-primary mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground">Importing…</p>
          <p className="text-xs text-muted-foreground mt-1">{progress.done} / {progress.total} records · batch #{progress.batch}</p>
          <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary transition-all" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
          </div>
        </div>
      )}

      {stage === "done" && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900/50 p-6 text-center">
          <div className="w-14 h-14 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto mb-3"><Check size={28} /></div>
          <p className="text-sm font-bold text-foreground">Import complete</p>
          <p className="text-xs text-muted-foreground mt-1">{rows.length} records saved to personal history.</p>
          <Link to="/partnership" className="mt-4 inline-block bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-medium">Done</Link>
        </div>
      )}
    </div>
  );
}