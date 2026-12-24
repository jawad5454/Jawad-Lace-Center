import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import { Printer, MessageCircle } from "lucide-react";
import { getColorBg, getContrastTextColor, getColorEmojiForName } from "@/lib/colors";
import BluetoothPrintButton from "@/components/printer/BluetoothPrintButton";
import { itemReceipt } from "@/lib/printer/receipts";

const categoryLabels = { LACE: "Lace", DAHGA: "Thread", PEARL: "Pearl" };

export default function PrintShareDialog({
  open,
  onOpenChange,
  item,
  quantities,
  limits,
  totalQty,
  totalAmount,
  allColors,
}) {
  const [shopkeeperNumber, setShopkeeperNumber] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (open) {
      base44
        .auth.me()
        .then((u) => {
          setShopkeeperNumber(u.shopkeeper_whatsapp || "");
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [open]);

  const generateMessage = () => {
    if (!item) return "";
    let msg = `*${categoryLabels[item.category] || ""} - ${item.name}*\n`;
    msg += `Price: ${item.price}\n`;
    msg += `Total Qty: ${totalQty}\n`;
    msg += `Total Amount: ${totalAmount}\n\n`;
    msg += `*Color details:*\n`;
    allColors.forEach((c) => {
      const q = Number(quantities[c]) || 0;
      if (q > 0) {
        const emoji = getColorEmojiForName(c, item?.color_bg_colors);
        msg += `${emoji} ${c}: ${q}\n`;
      }
    });
    return msg;
  };

  const handlePrint = () => {
    const colorsWithQty = allColors.filter(
      (c) => (Number(quantities[c]) || 0) > 0
    );
    const printContent = `
      <html dir="ltr">
      <head>
        <title>${item.name}</title>
        <style>
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; }
          body { font-family: Tahoma, sans-serif; padding: 20px; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          h1 { font-size: 18px; margin-bottom: 5px; }
          .cat { font-size: 12px; color: #666; margin-bottom: 10px; }
          .summary { display: flex; gap: 20px; margin: 10px 0; font-size: 13px; }
          .summary div { border: 1px solid #ddd; padding: 6px 12px; border-radius: 4px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th, td { border: 1px solid #ccc; padding: 8px 12px; text-align: right; font-size: 14px; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          th { background: #f1f5f9 !important; }
          .color-cell { font-weight: bold; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .total { font-weight: bold; background: #f8fafc !important; }
          @media print { * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } }
        </style>
      </head>
      <body>
        <div class="cat">${categoryLabels[item.category] || ""}</div>
        <h1>${item.name}</h1>
        <div class="summary">
          <div>Price: ${item.price}</div>
          <div>Total Qty: ${totalQty}</div>
          <div>Total Amount: ${totalAmount}</div>
        </div>
        <table>
          <tr><th>Color</th><th>Qty</th></tr>
          ${colorsWithQty
            .map((c) => {
              const bg = item?.color_bg_colors?.[c] || getColorBg(c) || "#ffffff";
              const txt = item?.color_text_colors?.[c] || getContrastTextColor(bg);
              return `<tr><td class="color-cell" style="background-color:${bg} !important;color:${txt} !important;-webkit-print-color-adjust:exact !important;print-color-adjust:exact !important;">${c}</td><td>${quantities[c]}</td></tr>`;
            })
            .join("")}
          <tr class="total"><td>Total</td><td>${totalQty}</td></tr>
        </table>
      </body>
      </html>
    `;
    const printWindow = window.open("", "_blank");
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 300);
  };

  const handleWhatsApp = async () => {
    try {
      await base44.auth.updateMe({ shopkeeper_whatsapp: shopkeeperNumber });
    } catch (e) {}
    const msg = generateMessage();
    const cleanNumber = shopkeeperNumber.replace(/[^0-9]/g, "");
    const url = cleanNumber
      ? `https://wa.me/${cleanNumber}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank");
  };

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Print / WhatsApp</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {/* Preview */}
          <div
            className="bg-slate-50 rounded-lg p-3 text-xs text-slate-600 max-h-40 overflow-y-auto whitespace-pre-wrap border border-slate-200"
            dir="ltr"
          >
            {generateMessage()}
          </div>
          {/* Shopkeeper number */}
          <div>
            <Label className="mb-1.5 block">Shopkeeper WhatsApp number</Label>
            <Input
              type="tel"
              value={shopkeeperNumber}
              onChange={(e) => setShopkeeperNumber(e.target.value)}
              placeholder="e.g. 923001234567"
              dir="ltr"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              With country code, without 0 or +
            </p>
          </div>
        </div>
        <DialogFooter className="flex-col gap-2 sm:flex-row">
          <BluetoothPrintButton
            className="flex-1"
            label="Bluetooth Print"
            spec={itemReceipt({
              name: item.name,
              categoryLabel: categoryLabels[item.category] || item.category,
              price: item.price,
              totalQty,
              totalAmount,
              colors: allColors.filter((c) => (Number(quantities[c]) || 0) > 0).map((c) => [c, Number(quantities[c]) || 0]),
            })}
          />
          <Button
            variant="outline"
            onClick={handlePrint}
            className="flex-1"
          >
            <Printer size={16} className="ml-1" />
            Print
          </Button>
          <Button
            onClick={handleWhatsApp}
            className="flex-1 bg-green-600 hover:bg-green-700"
          >
            <MessageCircle size={16} className="ml-1" />
            WhatsApp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}