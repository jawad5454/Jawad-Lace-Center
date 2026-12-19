// Free, offline, canvas-based color detection.
// No AI, no network, no credits. Pure browser pixel analysis.

// hex "#rrggbb" -> {r,g,b}
export const hexToRgb = (hex) => {
  if (!hex || typeof hex !== "string") return null;
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6) return null;
  const num = parseInt(h, 16);
  if (isNaN(num)) return null;
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
};

export const rgbToHex = ({ r, g, b }) =>
  "#" + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");

// Euclidean distance in RGB space
const colorDist = (a, b) => {
  const dr = a.r - b.r, dg = a.g - b.g, db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
};

// Load an image element from a URL (works for blob: and https: URLs)
const loadImage = (url) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });

// Downscale + read pixels from an image. Returns { data: Uint8ClampedArray, width, height }
const readPixels = async (imageUrl, maxDim = 200) => {
  const img = await loadImage(imageUrl);
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  return { data, width: w, height: h };
};

// Simple color quantization via k-means (k clusters). Returns array of { r,g,b, count }
const kmeans = (pixels, k = 6, iterations = 8) => {
  if (pixels.length === 0) return [];
  // init: pick k evenly spaced pixels
  const step = Math.max(1, Math.floor(pixels.length / k));
  let centers = [];
  for (let i = 0; i < k; i++) {
    const p = pixels[i * step] || pixels[0];
    centers.push({ r: p.r, g: p.g, b: p.b });
  }
  for (let iter = 0; iter < iterations; iter++) {
    const sums = centers.map(() => ({ r: 0, g: 0, b: 0, count: 0 }));
    for (const p of pixels) {
      let bi = 0, bd = Infinity;
      for (let i = 0; i < centers.length; i++) {
        const d = colorDist(p, centers[i]);
        if (d < bd) { bd = d; bi = i; }
      }
      const s = sums[bi];
      s.r += p.r; s.g += p.g; s.b += p.b; s.count++;
    }
    let moved = false;
    for (let i = 0; i < centers.length; i++) {
      const s = sums[i];
      if (s.count > 0) {
        const nr = s.r / s.count, ng = s.g / s.count, nb = s.b / s.count;
        if (Math.abs(nr - centers[i].r) + Math.abs(ng - centers[i].g) + Math.abs(nb - centers[i].b) > 3) moved = true;
        centers[i] = { r: nr, g: ng, b: nb, count: s.count };
      }
    }
    if (!moved) break;
  }
  return centers.map((c) => ({ ...c, r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b) })).sort((a, b) => b.count - a.count);
};

// Skip near-white / near-black / near-gray background pixels
const isBackground = (p, threshold = 18) => {
  const max = Math.max(p.r, p.g, p.b);
  const min = Math.min(p.r, p.g, p.b);
  if (max > 240 && min > 240) return true; // white-ish
  if (max < 18) return true; // black-ish
  if (max - min < threshold) return true; // gray-ish
  return false;
};

// Balanced tolerance: max RGB distance to consider a dominant color a "match" for a saved color.
const MATCH_TOLERANCE = 75;

/**
 * Detect dominant colors in an image and match them to saved colors.
 * @param {string} imageUrl - image URL (blob: or https:)
 * @param {Array<{name:string, hex:string}>} savedColors - [{name, hex}]
 * @returns {Promise<{matched: [{color, count, confidence, hex}], unmatched: [{hex, count}], totalPixels}>}
 */
export const detectColors = async (imageUrl, savedColors) => {
  const { data, width, height } = await readPixels(imageUrl, 220);
  const totalPixels = width * height;

  // Collect non-background pixels
  const pixels = [];
  for (let i = 0; i < data.length; i += 4) {
    const p = { r: data[i], g: data[i + 1], b: data[i + 2] };
    if (!isBackground(p)) pixels.push(p);
  }
  if (pixels.length === 0) {
    return { matched: [], unmatched: [], totalPixels, sampledPixels: 0 };
  }

  // Cluster into dominant colors — more clusters for multi-color photos
  const k = Math.min(16, Math.max(8, Math.floor(savedColors.length * 1.5) || 10));
  const clusters = kmeans(pixels, k, 10);
  const sampledPixels = pixels.length;

  // Build saved color RGB list
  const savedRgb = savedColors
    .map((sc) => {
      const rgb = hexToRgb(sc.hex);
      return rgb ? { name: sc.name, hex: sc.hex, rgb } : null;
    })
    .filter(Boolean);

  const matched = [];
  const unmatched = [];

  for (const cluster of clusters) {
    // fraction of non-background pixels this cluster represents
    const fraction = cluster.count / sampledPixels;
    // skip tiny clusters (noise) — lower threshold so smaller color groups show up
    if (fraction < 0.012) continue;

    const clusterRgb = { r: cluster.r, g: cluster.g, b: cluster.b };

    if (savedRgb.length > 0) {
      // find nearest saved color
      let best = null, bestDist = Infinity;
      for (const sc of savedRgb) {
        const d = colorDist(clusterRgb, sc.rgb);
        if (d < bestDist) { bestDist = d; best = sc; }
      }
      if (best && bestDist <= MATCH_TOLERANCE) {
        // confidence: closer = higher. 0 distance -> 100, tolerance -> ~0
        const confidence = Math.max(0, Math.round(100 * (1 - bestDist / MATCH_TOLERANCE)));
        // avoid duplicate saved color matches; keep the one with higher count
        const existing = matched.find((m) => m.color === best.name);
        if (existing) {
          if (cluster.count > existing._clusterCount) {
            existing.count += cluster.count;
            existing.confidence = Math.max(existing.confidence, confidence);
            existing._clusterCount = cluster.count;
          } else {
            existing.count += cluster.count;
          }
        } else {
          matched.push({ color: best.name, hex: best.hex, confidence, _clusterCount: cluster.count, count: cluster.count });
        }
      } else {
        unmatched.push({ hex: rgbToHex(clusterRgb), count: cluster.count, fraction });
      }
    } else {
      unmatched.push({ hex: rgbToHex(clusterRgb), count: cluster.count, fraction });
    }
  }

  // Sort matched by cluster size (most prominent first)
  matched.sort((a, b) => b._clusterCount - a._clusterCount);
  matched.forEach((m) => delete m._clusterCount);

  return { matched, unmatched, totalPixels, sampledPixels };
};

/**
 * Best-effort auto-count: estimate number of distinct color "blobs" per matched color
 * using a simple connected-components approach on a binary mask per color.
 * Returns { [colorName]: estimatedCount }.
 * This is approximate; manual override is always available.
 */
export const autoCountRegions = async (imageUrl, savedColors, tolerance = MATCH_TOLERANCE, unitSize = 1) => {
  const { data, width, height } = await readPixels(imageUrl, 300);
  const savedRgb = savedColors
    .map((sc) => {
      const rgb = hexToRgb(sc.hex);
      return rgb ? { name: sc.name, hex: sc.hex, rgb } : null;
    })
    .filter(Boolean);

  const counts = {};

  for (const sc of savedRgb) {
    // Build binary mask: pixels close to this saved color
    const mask = new Uint8Array(width * height);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const pr = data[i], pg = data[i + 1], pb = data[i + 2];
      const d = Math.sqrt((pr - sc.rgb.r) ** 2 + (pg - sc.rgb.g) ** 2 + (pb - sc.rgb.b) ** 2);
      if (d <= tolerance) mask[p] = 1;
    }

    // Connected components (4-neighbour) with a min blob size to filter noise.
    // We downsample by scanning with a block stride to speed up.
    const visited = new Uint8Array(width * height);
    const blockStride = 4; // sample every 4px
    // unitSize scales the minimum blob size — bigger units = larger threshold (filters noise)
    const minBlobPixels = Math.max(20, Math.floor((width * height) / 400) * Math.max(1, unitSize));
    let blobCount = 0;

    for (let y = 0; y < height; y += blockStride) {
      for (let x = 0; x < width; x += blockStride) {
        const idx = y * width + x;
        if (!mask[idx] || visited[idx]) continue;
        // BFS this blob
        const stack = [idx];
        let size = 0;
        visited[idx] = 1;
        while (stack.length) {
          const cur = stack.pop();
          size++;
          const cx = cur % width, cy = (cur / width) | 0;
          // 4 neighbours
          const nb = [
            cx > 0 ? cur - 1 : -1,
            cx < width - 1 ? cur + 1 : -1,
            cy > 0 ? cur - width : -1,
            cy < height - 1 ? cur + width : -1,
          ];
          for (const n of nb) {
            if (n < 0 || visited[n] || !mask[n]) continue;
            visited[n] = 1;
            stack.push(n);
          }
        }
        if (size * blockStride >= minBlobPixels) blobCount++;
      }
    }
    if (blobCount > 0) counts[sc.name] = blobCount;
  }

  return counts;
};

// ---- Reference-based scanning ----
// Sample average RGB from a circular region around a normalized point (nx, ny in 0-1)
export const sampleColorAt = async (imageUrl, nx, ny, radius = 0.05) => {
  const { data, width, height } = await readPixels(imageUrl, 400);
  const cx = Math.round(nx * width);
  const cy = Math.round(ny * height);
  const r = Math.max(3, Math.round(radius * Math.min(width, height)));
  let sr = 0, sg = 0, sb = 0, count = 0;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const px = cx + dx, py = cy + dy;
      if (px < 0 || px >= width || py < 0 || py >= height) continue;
      const idx = (py * width + px) * 4;
      sr += data[idx]; sg += data[idx + 1]; sb += data[idx + 2];
      count++;
    }
  }
  if (count === 0) return null;
  return { r: Math.round(sr / count), g: Math.round(sg / count), b: Math.round(sb / count) };
};

// Auto-sample colors by position: divide image into N vertical strips (left-to-right),
// sample center of each strip. Returns { [colorName]: {r,g,b} }
export const sampleReferenceByOrder = async (imageUrl, colorNames, columns = 1) => {
  const sigs = {};
  const n = colorNames.length;
  if (n === 0) return sigs;
  const cols = Math.max(1, columns);
  const rowsPerCol = Math.ceil(n / cols);
  const radius = cols > 1 ? 0.035 : 0.06;
  for (let i = 0; i < n; i++) {
    const col = Math.floor(i / rowsPerCol);
    const row = i % rowsPerCol;
    const nx = cols > 1 ? (col + 0.5) / cols : 0.5;
    const ny = rowsPerCol > 1 ? (row + 0.5) / rowsPerCol : 0.5;
    try {
      const rgb = await sampleColorAt(imageUrl, nx, ny, radius);
      if (rgb) sigs[colorNames[i]] = rgb;
    } catch {}
  }
  return sigs;
};

// Match reference signatures in a scan image, count distinct regions per color.
// Returns { counts: { [color]: count }, confidences: { [color]: 0-100 } }
export const matchReferenceRegions = async (imageUrl, signatures, tolerance = 85, unitSize = 1) => {
  const { data, width, height } = await readPixels(imageUrl, 300);
  const totalPixels = width * height;
  const counts = {};
  const confidences = {};

  for (const [colorName, sig] of Object.entries(signatures)) {
    const mask = new Uint8Array(width * height);
    let matchedPixels = 0;
    let totalDist = 0;
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const pr = data[i], pg = data[i + 1], pb = data[i + 2];
      const d = Math.sqrt((pr - sig.r) ** 2 + (pg - sig.g) ** 2 + (pb - sig.b) ** 2);
      if (d <= tolerance) { mask[p] = 1; matchedPixels++; totalDist += d; }
    }

    const fraction = matchedPixels / totalPixels;
    if (matchedPixels === 0) { counts[colorName] = 0; confidences[colorName] = 0; continue; }

    // confidence: closer average distance to signature = higher
    const avgDist = totalDist / matchedPixels;
    const distConfidence = Math.max(0, Math.round(100 * (1 - avgDist / tolerance)));
    const presenceConfidence = fraction > 0.003 ? 100 : Math.round(fraction * 30000);
    confidences[colorName] = Math.min(distConfidence, presenceConfidence);

    // connected components (4-neighbour, block-stride sampling)
    const visited = new Uint8Array(width * height);
    const blockStride = 4;
    const minBlobPixels = Math.max(20, Math.floor((width * height) / 400) * Math.max(1, unitSize));
    let blobCount = 0;
    for (let y = 0; y < height; y += blockStride) {
      for (let x = 0; x < width; x += blockStride) {
        const idx = y * width + x;
        if (!mask[idx] || visited[idx]) continue;
        const stack = [idx];
        let size = 0;
        visited[idx] = 1;
        while (stack.length) {
          const cur = stack.pop();
          size++;
          const cx = cur % width, cy = (cur / width) | 0;
          const nb = [
            cx > 0 ? cur - 1 : -1,
            cx < width - 1 ? cur + 1 : -1,
            cy > 0 ? cur - width : -1,
            cy < height - 1 ? cur + width : -1,
          ];
          for (const nbIdx of nb) {
            if (nbIdx < 0 || visited[nbIdx] || !mask[nbIdx]) continue;
            visited[nbIdx] = 1;
            stack.push(nbIdx);
          }
        }
        if (size * blockStride >= minBlobPixels) blobCount++;
      }
    }
    counts[colorName] = blobCount;
  }

  return { counts, confidences };
};