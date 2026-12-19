import { useEffect, useState } from "react";
import { getPrinterState, subscribePrinter } from "./bluetoothPrinter";

/** Live Bluetooth printer status: { supported, status, printerName, connected }. */
export function usePrinter() {
  const [state, setState] = useState(getPrinterState);
  useEffect(() => subscribePrinter(setState), []);
  return state;
}