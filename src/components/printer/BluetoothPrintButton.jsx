import { useState } from "react";
import { Bluetooth, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { printWithConnect, printerErrorMessage } from "@/lib/printer/bluetoothPrinter";

/** One tap = connect the paired printer (if needed) and print the receipt directly. */
export default function BluetoothPrintButton({
  spec,
  label = "Bluetooth Print",
  variant = "outline",
  size = "default",
  className = "",
  onDone,
}) {
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const handleClick = async () => {
    setBusy(true);
    try {
      await printWithConnect(spec);
      toast({ title: "Print bhej diya ✓", duration: 1500 });
      if (onDone) onDone();
    } catch (error) {
      toast({ title: printerErrorMessage(error), variant: "destructive", duration: 4000 });
    }
    setBusy(false);
  };

  return (
    <Button type="button" variant={variant} size={size} onClick={handleClick} disabled={busy} className={className}>
      {busy ? <Loader2 size={16} className="animate-spin" /> : <Bluetooth size={16} />}
      <span className="mr-1">{busy ? "Print ho raha hai…" : label}</span>
    </Button>
  );
}