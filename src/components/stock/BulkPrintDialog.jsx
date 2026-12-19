import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { getColorBg, getContrastTextColor } from "@/lib/colors";
import BluetoothPrintButton from "@/components/printer/BluetoothPrintButton";
import { categoryListReceipt } from "@/lib/printer/receipts";

const categoryLabels = { LACE: "Lace", DAHGA: "Thread", PEARL: "Pearl" };

export default function BulkPrintDialog({ open, onOpenChange, items, category }) {
  const { t } = useLanguage();

  const handlePrint = (withColors) => {
    const grandQty = items.reduce((s, i) => s + (i.total_quantity || 0), 0);
    const grandAmount = items.reduce((s, i) => s + (i.total_amount || 0), 0);
    const printContent = `
      <html dir="ltr">
      <head>
        <title>${categoryLabels[category] || category}</title>
        <style>
          body { font-family: Tahoma, sans-serif; padding: 20px; }
          h1 { font-size: 18px; margin-bottom: 5px; }
          .cat { font-size: 12px; color: #666; margin-bottom: 10px; }
          .item { margin-bottom: 12px; page-break-inside: avoid; border: 1px solid #ddd; border-radius: 6px; padding: 8px 10px; }
          .item-name { font-weight: bold; font-size: 14px; margin-bottom: 4px; }
          .item-summary { font-size: 11px; color: #555; margin-bottom: 6px; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th, td { border: 1px solid #ccc; padding: 4px 8px; text-align: right; }
          th { background: #f1f5f9; }
          .color-cell { font-weight: bold; }
          .total-row { font-weight: bold; background: #f8fafc; }
          .grand-total { margin-top: 15px; font-size: 15px; font-weight: bold; text-align: center; border: 2px solid #333; padding: 8px; border-radius: 6px; }
          @media print { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        </style>
      </head>
      <body>
        <div class="cat">${categoryLabels[category] || category}</div>
        <h1>${t("category.printAll")}</h1>
        ${items.map(item => {
          const qty = item.total_quantity || 0;
          const amount = item.total_amount || 0;
          const colors = item.color_quantities || {};
          const bgColors = item.color_bg_colors || {};
          const txtColors = item.color_text_colors || {};
          const colorEntries = Object.entries(colors).filter(([, q]) => Number(q) > 0);
          return `
            <div class="item">
              <div class="item-name">${item.name}</div>
              <div class="item-summary">Price: ${item.price} | Qty: ${qty} | Amount: ${amount.toLocaleString()}</div>
              ${withColors && colorEntries.length > 0 ? `
                <table>
                  <tr><th>Color</th><th>Qty</th></tr>
                  ${colorEntries.map(([c, q]) => {
                    const bg = bgColors[c] || getColorBg(c) || "#ffffff";
                    const txt = txtColors[c] || getContrastTextColor(bg);
                    return `<tr><td class="color-cell" style="background-color:${bg};color:${txt};">${c}</td><td>${q}</td></tr>`;
                  }).join("")}
                  <tr class="total-row"><td>Total</td><td>${qty}</td></tr>
                </table>
              ` : ''}
            </div>
          `;
        }).join("")}
        <div class="grand-total">Total Qty: ${grandQty} | Total Amount: ${grandAmount.toLocaleString()}</div>
      </body>
      </html>
    `;
    const printWindow = window.open("", "_blank");
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 300);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("category.printAll")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-slate-600 py-2">{items.length} {t("dashboard.items")}</p>
        <DialogFooter>
          <Button variant="outline" onClick={() => handlePrint(true)} className="flex-1"><Printer size={16} className="ml-1" /> {t("category.printWithColors")}</Button>
          <Button onClick={() => handlePrint(false)} className="flex-1"><Printer size={16} className="ml-1" /> {t("category.printWithoutColors")}</Button>
        </DialogFooter>
        <div className="grid grid-cols-2 gap-2 pb-1">
          <BluetoothPrintButton
            size="sm"
            label={t("category.printWithColors")}
            spec={categoryListReceipt({ categoryLabel: categoryLabels[category] || category, items, withColors: true })}
          />
          <BluetoothPrintButton
            size="sm"
            label={t("category.printWithoutColors")}
            spec={categoryListReceipt({ categoryLabel: categoryLabels[category] || category, items, withColors: false })}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}