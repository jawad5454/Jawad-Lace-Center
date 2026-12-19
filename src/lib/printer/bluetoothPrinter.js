import { buildRasterJob, canvasToRaster, isBluetoothPrintSupported } from "./escpos";
import { renderReceiptCanvas } from "./receiptCanvas";

const DEVICE_KEY = "thermal_printer_device_id";
const CHUNK_SIZE = 128;
const CHUNK_DELAY = 12;

// Service UUIDs used by common 58mm ESC/POS printers (BT-58 / BT500M and similar).
const OPTIONAL_SERVICES = [
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000ffe5-0000-1000-8000-00805f9b34fb",
  "000018f0-0000-1000-8000-00805f9b34fb",
  "0000ff80-0000-1000-8000-00805f9b34fb",
  "0000ff90-0000-1000-8000-00805f9b34fb",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "0000180f-0000-1000-8000-00805f9b34fb",
];

let status = "disconnected";
let printerName = "";
let device = null;
let characteristic = null;
const listeners = new Set();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function printerError(code, detail = "") {
  const error = new Error(detail || code);
  error.code = code;
  return error;
}

function normalizeError(error) {
  if (error && error.code) return error;
  if (error && error.name === "NotFoundError") return printerError("CANCELLED");
  return printerError("CONNECT_FAILED", (error && error.message) || "");
}

export function getPrinterState() {
  return {
    supported: isBluetoothPrintSupported(),
    status,
    printerName,
    connected: status === "connected" || status === "printing",
  };
}

export function subscribePrinter(listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function emit(nextStatus, name) {
  status = nextStatus;
  if (name !== undefined) printerName = name;
  const snapshot = getPrinterState();
  listeners.forEach((listener) => listener(snapshot));
}

function handleDisconnected() {
  characteristic = null;
  emit("disconnected");
}

async function findWritableCharacteristic(server) {
  let services = [];
  try { services = await server.getPrimaryServices(); } catch (e) { services = []; }
  for (const service of services) {
    let chars = [];
    try { chars = await service.getCharacteristics(); } catch (e) { continue; }
    for (const ch of chars) {
      if (ch.properties.writeWithoutResponse || ch.properties.write) return ch;
    }
  }
  return null;
}

async function attach(dev) {
  const server = await dev.gatt.connect();
  const ch = await findWritableCharacteristic(server);
  if (!ch) {
    try { dev.gatt.disconnect(); } catch (e) {}
    throw printerError("NO_CHANNEL");
  }
  device = dev;
  characteristic = ch;
  try { localStorage.setItem(DEVICE_KEY, dev.id); } catch (e) {}
  dev.addEventListener("gattserverdisconnected", handleDisconnected);
  emit("connected", dev.name || "Printer");
}

async function getRememberedDevice() {
  let id = null;
  try { id = localStorage.getItem(DEVICE_KEY); } catch (e) {}
  const bluetooth = typeof navigator !== "undefined" ? navigator.bluetooth : null;
  if (!id || !bluetooth || typeof bluetooth.getDevices !== "function") return null;
  try {
    const devices = await bluetooth.getDevices();
    return devices.find((d) => d.id === id) || null;
  } catch (e) {
    return null;
  }
}

export async function connectPrinter({ chooseNew = false } = {}) {
  if (!isBluetoothPrintSupported()) throw printerError("UNSUPPORTED");
  if (characteristic && device && device.gatt.connected) return getPrinterState();
  emit("connecting");
  try {
    if (!chooseNew) {
      const remembered = await getRememberedDevice();
      if (remembered) {
        await attach(remembered);
        return getPrinterState();
      }
    }
    const chosen = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: OPTIONAL_SERVICES,
    });
    await attach(chosen);
    return getPrinterState();
  } catch (error) {
    emit("disconnected");
    throw normalizeError(error);
  }
}

export async function disconnectPrinter({ forget = false } = {}) {
  characteristic = null;
  const current = device;
  device = null;
  try { if (current && current.gatt.connected) current.gatt.disconnect(); } catch (e) {}
  if (forget) {
    try { localStorage.removeItem(DEVICE_KEY); } catch (e) {}
    printerName = "";
  }
  emit("disconnected");
}

function resetConnection() {
  characteristic = null;
  try { if (device && device.gatt.connected) device.gatt.disconnect(); } catch (e) {}
  emit("disconnected");
}

async function writeBytes(bytes) {
  if (!characteristic) throw printerError("NOT_CONNECTED");
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.slice(i, i + CHUNK_SIZE);
    let written = false;
    for (let attempt = 0; attempt < 3 && !written; attempt++) {
      try {
        if (typeof characteristic.writeValueWithoutResponse === "function") await characteristic.writeValueWithoutResponse(chunk);
        else await characteristic.writeValue(chunk);
        written = true;
      } catch (error) {
        if (attempt === 2) throw printerError("WRITE_FAILED", (error && error.message) || "");
        await sleep(60);
      }
    }
    await sleep(CHUNK_DELAY);
  }
}

export async function printReceipt(spec) {
  if (!characteristic) throw printerError("NOT_CONNECTED");
  const canvas = await renderReceiptCanvas(spec);
  const job = buildRasterJob(canvasToRaster(canvas));
  emit("printing");
  try {
    await writeBytes(job);
  } finally {
    emit(characteristic ? "connected" : "disconnected");
  }
  return true;
}

/** Connects (remembered printer first) and prints in one tap. */
export async function printWithConnect(spec) {
  await connectPrinter();
  try {
    return await printReceipt(spec);
  } catch (error) {
    resetConnection();
    throw normalizeError(error);
  }
}

export function printerErrorMessage(error) {
  const code = error && error.code;
  if (code === "UNSUPPORTED") return "Is browser mein Bluetooth printing nahi chalti — Android phone par Chrome browser use karein.";
  if (code === "CANCELLED") return "Printer select nahi hua.";
  if (code === "NO_CHANNEL") return "Ye printer print command nahi le raha — printer on karke dobara try karein.";
  if (code === "NOT_CONNECTED") return "Pehle Settings mein printer connect karein.";
  if (code === "WRITE_FAILED") return "Printer tak data nahi pohncha — printer on hai? Dobara try karein.";
  return "Print nahi ho saka — printer on hai aur phone ki Bluetooth on hai?";
}

export { printerError };