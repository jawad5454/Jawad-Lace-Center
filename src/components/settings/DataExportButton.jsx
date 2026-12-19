import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import * as XLSX from "xlsx";
import { db } from "@/lib/offlineDb";
import { useToast } from "@/components/ui/use-toast";

export default function DataExportButton() {
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);

  const exportData = async () => {
    setExporting(true);
    try {
      const [orders, stock, khata, hisab, partnership] = await Promise.all([
        db.Order.list("-created_date", 5000),
        db.StockItem.list("sort_order", 5000),
        db.KhataEntry.list("-created_date", 5000),
        db.HisabTransaction.list("-date", 5000),
        db.PartnershipTx.list("-date", 5000),
      ]);

      const wb = XLSX.utils.book_new();
      const addSheet = (name, data) => {
        if (data && data.length > 0) {
          const cleaned = data.map(({ snapshot_before, snapshot_after, ...rest }) => rest);
          const ws = XLSX.utils.json_to_sheet(cleaned);
          XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
        }
      };

      addSheet("Orders", orders);
      addSheet("Stock", stock);
      addSheet("Khata", khata);
      addSheet("Hisab", hisab);
      addSheet("PartnershipTx", partnership);

      const date = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `jawad-lace-backup-${date}.xlsx`);
      toast({ title: "Backup exported", duration: 1500 });
    } catch (e) {
      toast({ title: "Export failed", variant: "destructive" });
    }
    setExporting(false);
  };

  return (
    <button onClick={exportData} disabled={exporting}
      className="w-full flex items-center justify-center gap-2 bg-white border-2 border-slate-200 text-slate-900 rounded-xl py-3 font-bold text-sm active:scale-[0.98] transition-all disabled:opacity-50">
      {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} Export Data Backup · بیک اپ
    </button>
  );
}