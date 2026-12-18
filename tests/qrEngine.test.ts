import { describe, expect, it } from "vitest";
import { createQrMatrix } from "@/engine/qr/createQrMatrix";
import { MIN_QR_VERSION, qrVersionToSize } from "@/engine/qr/qrOptions";
import { QrGenerationError } from "@/engine/qr/qrTypes";
import { renderQrMatrixToRgba } from "@/engine/qr/renderQrToRgba";

describe("QR matrix engine (Milestone 1)", () => {
  it("enforces minimum QR Version 3 (29x29) even for short payloads", () => {
    const matrix = createQrMatrix("hi");

    expect(matrix.version).toBe(MIN_QR_VERSION);
    expect(matrix.size).toBe(29);
    expect(matrix.modules).toHaveLength(29);
    expect(matrix.modules.every((row) => row.length === 29)).toBe(true);
    expect(matrix.payload).toBe("hi");
  });

  it("scales automatically above Version 3 for longer URLs", () => {
    const longUrl =
      "https://voxelink.studio/sculptures/dragon?palette=ember-crimson&scale=1.25&mode=qr&ref=benchmark-payload-test";
    const matrix = createQrMatrix(longUrl, { errorCorrectionLevel: "Q" });

    expect(matrix.version).toBeGreaterThan(MIN_QR_VERSION);
    expect(matrix.size).toBe(qrVersionToSize(matrix.version));
    expect(matrix.modules).toHaveLength(matrix.size);
    expect(matrix.payload).toBe(longUrl);
  });

  it("contains only binary 0/1 module values and preserves standard finder pattern corners", () => {
    const matrix = createQrMatrix("https://voxelink.studio/dragon");

    for (const row of matrix.modules) {
      for (const cell of row) {
        expect(cell === 0 || cell === 1).toBe(true);
      }
    }

    // Top-left, top-right, and bottom-left outer corners of the 7x7 finder patterns must be dark (1).
    const last = matrix.size - 1;
    expect(matrix.modules[0][0]).toBe(1);
    expect(matrix.modules[0][last]).toBe(1);
    expect(matrix.modules[last][0]).toBe(1);
    // Center of top-left finder pattern (row 3, col 3) must be dark (1).
    expect(matrix.modules[3][3]).toBe(1);
  });

  it("preserves exact user payload without trimming or silent mutation", () => {
    const payload = "  https://voxelink.studio  ";
    const matrix = createQrMatrix(payload);
    expect(matrix.payload).toBe(payload);
  });

  it("rejects empty and whitespace-only payloads with INVALID_PAYLOAD", () => {
    expect(() => createQrMatrix("")).toThrowError(QrGenerationError);
    expect(() => createQrMatrix("   \t\n  ")).toThrowError(QrGenerationError);

    try {
      createQrMatrix("");
    } catch (error) {
      expect(error).toBeInstanceOf(QrGenerationError);
      expect((error as QrGenerationError).code).toBe("INVALID_PAYLOAD");
    }
  });

  it("rejects payloads exceeding maximum allowed QR version", () => {
    const oversized = "https://voxelink.studio/" + "a".repeat(260);
    expect(() =>
      createQrMatrix(oversized, {
        errorCorrectionLevel: "H",
        maxVersion: 6,
      }),
    ).toThrowError(QrGenerationError);

    try {
      createQrMatrix(oversized, { errorCorrectionLevel: "H", maxVersion: 6 });
    } catch (error) {
      expect(error).toBeInstanceOf(QrGenerationError);
      expect((error as QrGenerationError).code).toBe("PAYLOAD_TOO_LONG");
    }
  });

  it("renders quiet zone as pure white pixels surrounding the QR matrix", () => {
    const matrix = createQrMatrix("VOXELINK", { quietZone: 4 });
    const image = renderQrMatrixToRgba(matrix, 4);

    const expectedTotalModules = matrix.size + 8;
    expect(image.totalModules).toBe(expectedTotalModules);
    expect(image.width).toBe(expectedTotalModules * 4);
    expect(image.height).toBe(expectedTotalModules * 4);

    // Top-left pixel inside quiet zone must be opaque white (#FFFFFF).
    expect(Array.from(image.data.slice(0, 4))).toEqual([255, 255, 255, 255]);

    // First pixel of module (0, 0) (top-left finder corner) must be opaque black (#000000).
    const firstModulePx = 4 * 4;
    const idx = (firstModulePx * image.width + firstModulePx) * 4;
    expect(Array.from(image.data.slice(idx, idx + 4))).toEqual([0, 0, 0, 255]);
  });
});
