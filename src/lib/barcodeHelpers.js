import { base44 } from "@/api/base44Client";

// Generate a deterministic, short, typable code for an item+color.
export function generateCodeValue(itemId, color = "") {
  const idPart = Number(itemId?.replace(/[^0-9a-f]/gi, "").slice(-6, -1) || 0) || Math.abs(hashCode(itemId || "")) % 100000;
  const base = idPart.toString(36).toUpperCase().padStart(3, "0").slice(0, 4);
  const colorPart = color ? "-" + color.slice(0, 3).toUpperCase() : "";
  return `ALB-${base}${colorPart}`;
}

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h << 5) - h + str.charCodeAt(i);
  return h;
}

// Check if the browser supports the BarcodeDetector API.
export function isBarcodeDetectorSupported() {
  return typeof window !== "undefined" && "BarcodeDetector" in window;
}

// Render a barcode-style label to a canvas and return a data URL.
// This renders a deterministic width-modulated barcode visual plus the code text —
// printable as a label; the code_value is the source of truth for manual entry / lookup.
export function renderBarcodeLabel(canvas, codeValue, labelText = "") {
  if (!canvas) return "";
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // Build bar widths from the code characters (deterministic).
  const code = codeValue || "ALB-000";
  const bars = [];
  for (let i = 0; i < code.length; i++) {
    const c = code.charCodeAt(i);
    // each char produces a bar (width 1-3) + space (width 1-3)
    bars.push(1 + (c % 3));
    bars.push(1 + ((c >> 2) % 3));
  }
  // start + stop bars
  const allBars = [2, 1, ...bars, 2, 1, 2];

  const margin = 16;
  const barTop = 14;
  const barBottom = H - 34;
  const totalUnits = allBars.reduce((s, w) => s + w, 0);
  const unitW = (W - margin * 2) / totalUnits;

  let x = margin;
  ctx.fillStyle = "#000000";
  for (let i = 0; i < allBars.length; i++) {
    const w = allBars[i];
    if (i % 2 === 0) {
      ctx.fillRect(Math.round(x), barTop, Math.max(1, Math.round(unitW * w)), barBottom - barTop);
    }
    x += unitW * w;
  }

  // Code text beneath bars
  ctx.fillStyle = "#000000";
  ctx.font = "bold 14px monospace";
  ctx.textAlign = "center";
  ctx.fillText(codeValue || "", W / 2, H - 16);

  if (labelText) {
    ctx.font = "10px sans-serif";
    ctx.fillText(labelText, W / 2, H - 4);
  }
  return canvas.toDataURL("image/png");
}

// Look up a StockItem by scanned code_value (Barcode entity) and return { item, color }.
export async function lookupByBarcode(code) {
  try {
    const matches = await base44.entities.Barcode.filter({ code_value: code }, "-created_date", 5);
    if (matches.length === 0) return null;
    const bc = matches[0];
    const item = await base44.entities.StockItem.get(bc.item_id);
    return { item, color: bc.color || "" };
  } catch (e) {
    return null;
  }
}

// Save (or update) a barcode for an item+color.
export async function saveBarcode(item, color, codeValue, imageUrl) {
  const existing = await base44.entities.Barcode.filter({ item_id: item.id, color: color || "" }, "-created_date", 1);
  if (existing.length > 0) {
    return base44.entities.Barcode.update(existing[0].id, { code_value: codeValue, image_url: imageUrl });
  }
  return base44.entities.Barcode.create({
    item_id: item.id,
    item_name: item.name,
    color: color || "",
    code_value: codeValue,
    image_url: imageUrl,
  });
}