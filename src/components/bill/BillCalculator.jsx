import { useState } from "react";
import { Calculator } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import CalculatorPanel from "@/components/bill/CalculatorPanel";

export default function BillCalculator({ stockItems = [], onAddLine, billTotal = 0, billCount = 0, customerName = "", customerPhone = "", onSetCustomer, onSetPhone }) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button className="fixed bottom-24 right-3 lg:bottom-6 lg:right-6 z-40 flex items-center gap-2 bg-slate-900 text-white rounded-full pl-3 pr-4 py-3 shadow-lg active:scale-95 transition-transform">
          <Calculator size={18} />
          <span className="text-sm font-bold">Calculator</span>
        </button>
      </SheetTrigger>
      <SheetContent side="bottom" className="rounded-t-3xl p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] max-h-[92vh] overflow-y-auto">
        <SheetHeader className="mb-1 text-left">
          <SheetTitle className="text-base font-heading text-slate-900">Calculator · حساب</SheetTitle>
        </SheetHeader>
        <CalculatorPanel active={open} stockItems={stockItems} onAddLine={onAddLine} billTotal={billTotal} billCount={billCount} customerName={customerName} customerPhone={customerPhone} onSetCustomer={onSetCustomer} onSetPhone={onSetPhone} />
      </SheetContent>
    </Sheet>
  );
}