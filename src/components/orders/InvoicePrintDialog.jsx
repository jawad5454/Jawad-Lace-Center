import { Printer } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import InvoiceBill from "@/components/orders/InvoiceBill";
import BluetoothPrintButton from "@/components/printer/BluetoothPrintButton";
import { linesToBillItems, orderBillReceipt } from "@/lib/printer/receipts";

// Invoice dialog — now a thin wrapper around the shared InvoiceBill generator.
export default function InvoicePrintDialog({ open, onOpenChange, order, lines }) {
  const billRows = linesToBillItems(lines);
  const totalQty = billRows.reduce((sum, row) => sum + row.qty, 0);
  const subtotal = billRows.reduce((sum, row) => sum + row.total_amount, 0);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[92vh] overflow-y-auto p-0">
        <DialogHeader className="px-4 pt-4 pb-2 border-b border-border sticky top-0 bg-card z-10">
          <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
            <Printer size={16} /> Invoice
          </DialogTitle>
        </DialogHeader>
        <div className="p-4">
          <InvoiceBill order={order} lines={lines} />
          <BluetoothPrintButton
            className="w-full mt-3"
            label="Bluetooth se direct print"
            spec={orderBillReceipt({
              items: billRows,
              subtotal,
              totalQty,
              dateLabel: order?.date ? new Date(order.date).toLocaleDateString("en-GB") : undefined,
              customer: order?.customer_name,
              phone: order?.customer_phone,
            })}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}