import { describe, expect, it } from "vitest";
import { createQrMatrix } from "@/engine/qr/createQrMatrix";
import { ERROR_CORRECTION_LEVELS } from "@/engine/qr/qrOptions";
import { renderQrMatrixToRgba } from "@/engine/qr/renderQrToRgba";
import { validateQrRgbaBuffer } from "@/engine/validation/validateQrBuffer";

describe("QR round-trip decode validation (jsQR)", () => {
  it.each([
    "VOXELINK",
    "https://voxelink.studio/dragon",
    "https://voxelink.studio/sculptures/dragon?palette=ember&scale=1.25&mode=qr",
    "Hello 3D QR World! #12345",
  ])("decodes rendered QR matrix back to exact payload: %s", (payload) => {
    const matrix = createQrMatrix(payload);
    const rendered = renderQrMatrixToRgba(matrix, 10);
    const result = validateQrRgbaBuffer(rendered, payload);

    expect(result.valid).toBe(true);
    expect(result.decodedText).toBe(payload);
    expect(result.expectedText).toBe(payload);
    expect(result.error).toBeUndefined();
  });

  it("decodes cleanly across all error correction levels (L, M, Q, H)", () => {
    const payload = "https://voxelink.studio/ec-check";

    for (const level of ERROR_CORRECTION_LEVELS) {
      const matrix = createQrMatrix(payload, { errorCorrectionLevel: level });
      const rendered = renderQrMatrixToRgba(matrix, 8);
      const result = validateQrRgbaBuffer(rendered, payload);

      expect(result.valid).toBe(true);
      expect(result.decodedText).toBe(payload);
    }
  });

  it("decodes cleanly at multiple capture resolutions", () => {
    const payload = "https://voxelink.studio/resolution-test";
    const matrix = createQrMatrix(payload);

    for (const pixelsPerModule of [4, 8, 16]) {
      const rendered = renderQrMatrixToRgba(matrix, pixelsPerModule);
      const result = validateQrRgbaBuffer(rendered, payload);
      expect(result.valid).toBe(true);
      expect(result.decodedText).toBe(payload);
    }
  });

  it("fails validation when decoded payload does not match expected text", () => {
    const matrix = createQrMatrix("https://voxelink.studio/actual");
    const rendered = renderQrMatrixToRgba(matrix, 8);
    const result = validateQrRgbaBuffer(
      rendered,
      "https://voxelink.studio/different",
    );

    expect(result.valid).toBe(false);
    expect(result.decodedText).toBe("https://voxelink.studio/actual");
    expect(result.error).toBeDefined();
  });

  it("fails validation on blank white images", () => {
    const width = 200;
    const height = 200;
    const blank = new Uint8ClampedArray(width * height * 4).fill(255);
    const result = validateQrRgbaBuffer(
      { data: blank, width, height },
      "VOXELINK",
    );

    expect(result.valid).toBe(false);
    expect(result.decodedText).toBeUndefined();
  });

  it("rejects inverted (white-on-black) QR images to protect dark-on-light invariant", () => {
    const payload = "VOXELINK";
    const matrix = createQrMatrix(payload);
    const rendered = renderQrMatrixToRgba(matrix, 8);

    const inverted = new Uint8ClampedArray(rendered.data.length);
    for (let i = 0; i < rendered.data.length; i += 4) {
      inverted[i] = 255 - rendered.data[i];
      inverted[i + 1] = 255 - rendered.data[i + 1];
      inverted[i + 2] = 255 - rendered.data[i + 2];
      inverted[i + 3] = 255;
    }

    const result = validateQrRgbaBuffer(
      { data: inverted, width: rendered.width, height: rendered.height },
      payload,
    );

    expect(result.valid).toBe(false);
  });
});
