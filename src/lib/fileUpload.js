import { base44 } from "@/api/base44Client";

// Auto-enhance: white balance, contrast stretch, saturation boost, subtle sharpen.
// Makes ordinary product photos look closer to polished catalog shots while
// keeping the real product intact.
function enhancePixels(ctx, width, height) {
  let data;
  try {
    data = ctx.getImageData(0, 0, width, height);
  } catch (e) {
    return; // CORS / tainted canvas — skip enhancement
  }
  const d = data.data;
  const n = d.length;

  // 1) Auto white balance + gather stats
  let rSum = 0, gSum = 0, bSum = 0, lSum = 0, count = 0;
  for (let i = 0; i < n; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    rSum += r; gSum += g; bSum += b;
    lSum += 0.299 * r + 0.587 * g + 0.114 * b;
    count++;
  }
  const rAvg = rSum / count, gAvg = gSum / count, bAvg = bSum / count;
  const gray = lSum / count;
  // factors nudging the average toward neutral gray (clamped so we don't warp)
  const fR = Math.max(0.8, Math.min(1.25, gray / Math.max(1, rAvg)));
  const fG = Math.max(0.8, Math.min(1.25, gray / Math.max(1, gAvg)));
  const fB = Math.max(0.8, Math.min(1.25, gray / Math.max(1, bAvg)));

  // 2) Build luminance histogram for contrast stretch
  const hist = new Array(256).fill(0);
  const tmp = new Float32Array(n); // store wb-adjusted values
  for (let i = 0; i < n; i += 4) {
    let r = rAvg === 0 ? d[i] : d[i] * fR;
    let g = gAvg === 0 ? d[i + 1] : d[i + 1] * fG;
    let b = bAvg === 0 ? d[i + 2] : d[i + 2] * fB;
    r = r < 0 ? 0 : r > 255 ? 255 : r;
    g = g < 0 ? 0 : g > 255 ? 255 : g;
    b = b < 0 ? 0 : b > 255 ? 255 : b;
    tmp[i] = r; tmp[i + 1] = g; tmp[i + 2] = b;
    const l = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    hist[l]++;
  }
  // find 1st and 99th percentile
  const cut = Math.floor(count * 0.01);
  let lo = 0, hi = 255, acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= cut) { lo = v; break; } }
  acc = 0;
  for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= cut) { hi = v; break; } }
  if (hi <= lo) { lo = 0; hi = 255; }
  const range = hi - lo;
  // gain + offset for contrast stretch
  const gain = 255 / range;
  // mild brightness lift toward mid-key (target ~128)
  const offset = -lo + (128 - (lo + hi) / 2) * 0.3;

  const sat = 1.18; // saturation boost
  const sharp = 0.35; // unsharp strength

  // 3) Apply contrast + saturation into d (in place)
  for (let i = 0; i < n; i += 4) {
    let r = tmp[i], g = tmp[i + 1], b = tmp[i + 2];
    // contrast stretch
    r = (r - lo) * gain + offset;
    g = (g - lo) * gain + offset;
    b = (b - lo) * gain + offset;
    // saturation
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    r = l + (r - l) * sat;
    g = l + (g - l) * sat;
    b = l + (b - l) * sat;
    d[i] = r < 0 ? 0 : r > 255 ? 255 : r;
    d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
  }

  // 4) Subtle unsharp mask (3x3) — only if not too large to keep it snappy
  if (width * height <= 1600 * 1600) {
    const src = new Uint8ClampedArray(d);
    const w = width;
    // kernel: center 1+4k, neighbors -k
    const k = sharp / 4;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) {
          const center = src[idx + c];
          const blur = (src[idx - 4 + c] + src[idx + 4 + c] + src[idx - w * 4 + c] + src[idx + w * 4 + c]) / 4;
          let v = center + (center - blur) * (sharp * 4);
          d[idx + c] = v < 0 ? 0 : v > 255 ? 255 : v;
        }
      }
    }
  }

  ctx.putImageData(data, 0, 0);
}

async function compressImage(file, maxWidth = 1280, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        try { enhancePixels(ctx, width, height); } catch (err) { /* keep original on any failure */ }
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(new File([blob], file.name?.replace(/\.\w+$/, ".jpg") || "scan.jpg", { type: "image/jpeg" }));
            } else {
              reject(new Error("Compression failed"));
            }
          },
          "image/jpeg",
          quality
        );
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function uploadFile(file) {
  if (file.type && file.type.startsWith("image/")) {
    try {
      file = await compressImage(file);
    } catch (e) {
      // fall back to original
    }
  }
  return await base44.integrations.Core.UploadFile({ file });
}