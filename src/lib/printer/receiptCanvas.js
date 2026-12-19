// Renders a receipt (Urdu / English) onto a 384 dot wide canvas — the printer
// prints it as a bitmap, so Urdu names come out exactly like on screen.
const WIDTH = 384;
const PAD = 12;
const FONT_STACK = '"Noto Naskh Arabic", "Plus Jakarta Sans", Tahoma, Arial, sans-serif';

const fontOf = (size, bold) => `${bold ? "700" : "400"} ${size}px ${FONT_STACK}`;
const hasUrdu = (text) => /[\u0600-\u06FF]/.test(String(text == null ? "" : text));
const lineHeight = (size, text) => Math.round(size * (hasUrdu(text) ? 1.85 : 1.5));

async function ensureFont() {
  if (typeof document === "undefined" || !document.fonts || !document.fonts.load) return;
  try {
    await Promise.all([
      document.fonts.load('700 28px "Noto Naskh Arabic"'),
      document.fonts.load('400 17px "Noto Naskh Arabic"'),
    ]);
    await document.fonts.ready;
  } catch (e) {}
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text == null ? "" : text).split(/\s+/).filter(Boolean);
  if (!words.length) return [""];
  const lines = [];
  let line = words[0];
  for (let i = 1; i < words.length; i++) {
    const next = `${line} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) line = next;
    else { lines.push(line); line = words[i]; }
  }
  lines.push(line);
  return lines;
}

export async function renderReceiptCanvas(spec = {}) {
  await ensureFont();
  const maxW = WIDTH - PAD * 2;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  // Dynamic height so long lists with per-item 1" gaps don't clip.
  const blockEstimate = (spec.blocks || []).reduce(
    (s, b) => s + 40 + Math.max(1, (b.rows || []).length) * 60 + (b.dividerAfter ? 14 : 0) + (b.gapAfter != null ? b.gapAfter : 6),
    0
  );
  canvas.height = Math.min(40000, Math.max(6000, 300 + (spec.meta?.length || 0) * 30 + blockEstimate + 300));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, WIDTH, canvas.height);
  ctx.fillStyle = "#000000";
  ctx.textBaseline = "top";
  let y = PAD;

  const drawLine = (text, { size = 17, bold = false, align = "left", gap = 3 } = {}) => {
    ctx.font = fontOf(size, bold);
    ctx.textAlign = align;
    const anchorX = align === "center" ? WIDTH / 2 : align === "right" ? WIDTH - PAD : PAD;
    for (const l of wrapText(ctx, text, maxW)) {
      ctx.fillText(l, anchorX, y);
      y += lineHeight(size, l) + gap;
    }
  };

  const drawPair = (left, right, { size = 16, bold = false, gap = 3 } = {}) => {
    ctx.font = fontOf(size, bold);
    const rightText = right == null || right === "" ? "" : String(right);
    const rightWidth = rightText ? ctx.measureText(rightText).width : 0;
    const leftMax = Math.max(70, maxW - rightWidth - (rightWidth ? 12 : 0));
    const lines = wrapText(ctx, left, leftMax);
    const lh = lineHeight(size, left);
    if (lines.length === 1) {
      ctx.textAlign = "left";
      ctx.fillText(lines[0], PAD, y);
      if (rightText) { ctx.textAlign = "right"; ctx.fillText(rightText, WIDTH - PAD, y); }
      y += lh + gap;
      return;
    }
    ctx.textAlign = "left";
    lines.forEach((l, i) => ctx.fillText(l, PAD, y + i * lh));
    y += lines.length * lh;
    if (rightText) { ctx.textAlign = "right"; ctx.fillText(rightText, WIDTH - PAD, y); y += lh; }
    y += gap;
  };

  const drawDivider = () => {
    ctx.save();
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(PAD, y + 5);
    ctx.lineTo(WIDTH - PAD, y + 5);
    ctx.stroke();
    ctx.restore();
    y += 14;
  };

  const contact = spec.contact || [];
  if (spec.title) drawLine(spec.title, { size: 28, bold: true, align: "center", gap: 2 });
  if (spec.subtitle) drawLine(spec.subtitle, { size: 17, bold: spec.subtitleBold === true, align: "center", gap: 2 });
  contact.forEach((c) => drawLine(c, { size: 12, align: "center", gap: 2 }));
  if (spec.title || spec.subtitle || contact.length) drawDivider();

  const meta = spec.meta || [];
  meta.forEach(([label, value]) => drawPair(label, value, { size: 16 }));
  if (meta.length) drawDivider();

  (spec.blocks || []).forEach((block) => {
    if (block.heading) drawLine(block.heading, { size: 15, bold: true, gap: 1 });
    (block.rows || []).forEach(([left, right]) => drawPair(left, right, { size: 16 }));
    if (block.dividerAfter) drawDivider();
    y += block.gapAfter != null ? block.gapAfter : 6;
  });

  const totals = spec.totals || [];
  if (totals.length) {
    if (!spec.skipTotalsDivider) drawDivider();
    totals.forEach(([label, value]) => drawPair(label, value, { size: 18, bold: true, gap: 2 }));
  }

  const footer = spec.footer || [];
  if (footer.length) {
    drawDivider();
    footer.forEach((line) => drawLine(line, { size: 12, align: "center", gap: 2 }));
  }

  const height = Math.max(90, Math.ceil(y + PAD));
  const out = document.createElement("canvas");
  out.width = WIDTH;
  out.height = height;
  const octx = out.getContext("2d");
  octx.fillStyle = "#ffffff";
  octx.fillRect(0, 0, WIDTH, height);
  octx.drawImage(canvas, 0, 0);
  return out;
}