/**
 * Core QR module value convention:
 * - 1: dark module (#000000)
 * - 0: light module (#FFFFFF)
 *
 * Matrix indexing convention:
 * - modules[row][col]
 * - row 0 is the top edge; row (size - 1) is the bottom edge
 * - col 0 is the left edge; col (size - 1) is the right edge
 */
export type QrModule = 0 | 1;

export type QrErrorCorrectionLevel = "L" | "M" | "Q" | "H";

export interface QrMatrix {
  size: number;
  version: number;
  modules: QrModule[][];
  payload: string;
  quietZone: number;
  errorCorrectionLevel: QrErrorCorrectionLevel;
}

export interface QrGenerationOptions {
  errorCorrectionLevel?: QrErrorCorrectionLevel;
  quietZone?: number;
  minVersion?: number;
  maxVersion?: number;
}

export interface QrRgbaImage {
  width: number;
  height: number;
  pixelsPerModule: number;
  totalModules: number;
  data: Uint8ClampedArray;
}

export class QrGenerationError extends Error {
  public readonly code:
    | "INVALID_PAYLOAD"
    | "INVALID_OPTIONS"
    | "PAYLOAD_TOO_LONG"
    | "ADAPTER_ERROR";

  constructor(
    code:
      | "INVALID_PAYLOAD"
      | "INVALID_OPTIONS"
      | "PAYLOAD_TOO_LONG"
      | "ADAPTER_ERROR",
    message: string,
  ) {
    super(message);
    this.name = "QrGenerationError";
    this.code = code;
  }
}
