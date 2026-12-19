import { useState } from "react";
import { Bluetooth, BluetoothConnected, Loader2, Printer, RefreshCw, Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { usePrinter } from "@/lib/printer/usePrinter";
import { connectPrinter, disconnectPrinter, printerErrorMessage, printWithConnect } from "@/lib/printer/bluetoothPrinter";
import { printerTestReceipt } from "@/lib/printer/receipts";

/** Settings card: pair the 58mm Bluetooth printer once, then print from anywhere. */
export default function PrinterCard() {
  const { supported, connected, printerName, status } = usePrinter();
  const [busy, setBusy] = useState("");
  const { toast } = useToast();

  const run = async (tag, action, successTitle) => {
    setBusy(tag);
    try {
      await action();
      if (successTitle) toast({ title: successTitle, duration: 1800 });
    } catch (error) {
      toast({ title: printerErrorMessage(error), variant: "destructive", duration: 4000 });
    }
    setBusy("");
  };

  const statusLabel = connected
    ? `${printerName || "Printer"} connected ✓`
    : status === "connecting"
    ? "Connect ho raha hai…"
    : supported
    ? "Printer connect nahi hai"
    : "Is browser mein supported nahi";

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 mb-3">
      <div className="flex items-center gap-2 mb-3">
        <Printer size={18} className="text-slate-400" />
        <h3 className="font-medium text-slate-900 text-sm">Bluetooth Printer (58mm)</h3>
      </div>

      <div className="flex items-center gap-2 mb-3">
        {connected ? <BluetoothConnected size={16} className="text-emerald-600 shrink-0" /> : <Bluetooth size={16} className="text-slate-400 shrink-0" />}
        <span className={`text-sm ${connected ? "text-emerald-700 font-medium" : "text-slate-500"}`}>{statusLabel}</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {!connected ? (
          <Button size="sm" onClick={() => run("connect", () => connectPrinter(), "Printer connect ho gaya ✓")} disabled={!!busy || !supported}>
            {busy === "connect" ? <Loader2 size={14} className="animate-spin" /> : <Bluetooth size={14} />}
            <span className="mr-1">Printer connect karein</span>
          </Button>
        ) : (
          <Button size="sm" variant="outline" onClick={() => run("disconnect", () => disconnectPrinter(), "Printer disconnect")} disabled={!!busy}>
            <Unplug size={14} /> <span className="mr-1">Disconnect</span>
          </Button>
        )}

        <Button size="sm" variant="outline" onClick={() => run("test", () => printWithConnect(printerTestReceipt()))} disabled={!!busy || !supported}>
          {busy === "test" ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
          <span className="mr-1">Test parchi</span>
        </Button>

        <Button
          size="sm"
          variant="outline"
          onClick={() => run("change", () => connectPrinter({ chooseNew: true }), "Naya printer connect ho gaya ✓")}
          disabled={!!busy || !supported}
        >
          {busy === "change" ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          <span className="mr-1">Printer badlein</span>
        </Button>
      </div>

      <p className="text-[11px] text-slate-400 mt-3 leading-relaxed">
        Ek dafa connect karne ke baad printer phone mein yaad rehta hai — phir har bill/list mein sirf Bluetooth print dabayen.
        Ye Android phone ke Chrome browser mein chalta hai. Phone ki Bluetooth settings se pair karna zaroori nahi.
      </p>
    </div>
  );
}