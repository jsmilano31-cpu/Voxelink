import { DEFAULT_PIXELS_PER_MODULE } from "./qrOptions";
import type { QrMatrix, QrRgbaImage } from "./qrTypes";

/**
 * Pure RGBA pixel renderer for a QrMatrix + quiet zone.
 * Works identically in browser canvases and Node/Vitest environments.
 */
export function renderQrMatrixToRgba(
  matrix: QrMatrix,
  pixelsPerModule: number = DEFAULT_PIXELS_PER_MODULE,
): QrRgbaImage {
  if (!Number.isInteger(pixelsPerModule) || pixelsPerModule < 1) {
    throw new RangeError("pixelsPerModule must be a positive integer.");
  }

  const totalModules = matrix.size + matrix.quietZone * 2;
  const width = totalModules * pixelsPerModule;
  const height = width;
  const data = new Uint8ClampedArray(width * height * 4);

  // Fill entire image (including quiet zone) with pure opaque white (#FFFFFF).
  data.fill(255);

  const offsetPx = matrix.quietZone * pixelsPerModule;

  for (let row = 0; row < matrix.size; row++) {
    const rowModules = matrix.modules[row];
    const startY = offsetPx + row * pixelsPerModule;

    for (let col = 0; col < matrix.size; col++) {
      if (rowModules[col] !== 1) {
        continue;
      }

      const startX = offsetPx + col * pixelsPerModule;
      for (let dy = 0; dy < pixelsPerModule; dy++) {
        const y = startY + dy;
        let idx = (y * width + startX) * 4;
        for (let dx = 0; dx < pixelsPerModule; dx++) {
          data[idx] = 0;
          data[idx + 1] = 0;
          data[idx + 2] = 0;
          data[idx + 3] = 255;
          idx += 4;
        }
      }
    }
  }

  return {
    width,
    height,
    pixelsPerModule,
    totalModules,
    data,
  };
}

/**
 * Renders the QrMatrix pixel-perfectly onto an HTMLCanvasElement and returns
 * the rendered RGBA image for immediate jsQR validation.
 */
export function drawQrMatrixToCanvas(
  canvas: HTMLCanvasElement,
  matrix: QrMatrix,
  pixelsPerModule: number = DEFAULT_PIXELS_PER_MODULE,
): QrRgbaImage {
  const rendered = renderQrMatrixToRgba(matrix, pixelsPerModule);
  canvas.width = rendered.width;
  canvas.height = rendered.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to acquire 2D canvas context.");
  }

  const imageData = ctx.createImageData(rendered.width, rendered.height);
  imageData.data.set(rendered.data);
  ctx.putImageData(imageData, 0, 0);

  return rendered;
}
