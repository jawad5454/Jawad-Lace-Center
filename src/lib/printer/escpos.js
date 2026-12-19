// ESC/POS helpers for a 58mm (384 dot) Bluetooth thermal printer.
export const PAPER_WIDTH = 384;

export function isBluetoothPrintSupported() {
  return typeof navigator !== "undefined" && !!navigator.bluetooth;
}

/** Turns a canvas into a 1-bit ESC/POS raster bitmap. */
export function canvasToRaster(canvas) {
  const width = canvas.width;
  const height = canvas.height;
  const pixels = canvas.getContext("2d").getImageData(0, 0, width, height).data;
  const bytesPerRow = (width + 7) >> 3;
  const bytes = new Uint8Array(bytesPerRow * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * bytesPerRow;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (pixels[i + 3] < 100) continue;
      const lum = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
      if (lum < 150) bytes[rowStart + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  return { bytes, width, height, bytesPerRow };
}

/** Wraps the raster bitmap in the ESC/POS commands the printer needs. */
export function buildRasterJob(raster, { feed = 4 } = {}) {
  const head = Uint8Array.from([
    0x1b, 0x40, // init
    0x1d, 0x76, 0x30, 0x00, // GS v 0 raster bit image
    raster.bytesPerRow & 0xff, (raster.bytesPerRow >> 8) & 0xff,
    raster.height & 0xff, (raster.height >> 8) & 0xff,
  ]);
  const tail = Uint8Array.from([0x1b, 0x64, feed]); // feed n lines
  const job = new Uint8Array(head.length + raster.bytes.length + tail.length);
  job.set(head, 0);
  job.set(raster.bytes, head.length);
  job.set(tail, head.length + raster.bytes.length);
  return job;
}