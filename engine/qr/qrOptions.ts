import type { QrErrorCorrectionLevel, QrGenerationOptions } from "./qrTypes";

export const ERROR_CORRECTION_LEVELS: readonly QrErrorCorrectionLevel[] = [
  "L",
  "M",
  "Q",
  "H",
] as const;

export const DEFAULT_ERROR_CORRECTION_LEVEL: QrErrorCorrectionLevel = "M";

/** Standard QR quiet zone is 4 modules on every side. */
export const DEFAULT_QUIET_ZONE = 4;
export const MIN_QUIET_ZONE = 2;
export const MAX_QUIET_ZONE = 8;

/**
 * Enforce minimum QR Version 3 (29x29) so even short payloads have enough
 * voxel resolution to express the sculpted Dragon blueprint cleanly.
 */
export const MIN_QR_VERSION = 3;

/**
 * Cap at QR Version 10 (57x57) for MVP so 3D voxel geometry remains sharp,
 * legible, and responsive on average laptops.
 */
export const MAX_QR_VERSION = 10;

export const DEFAULT_PIXELS_PER_MODULE = 12;

export function qrVersionToSize(version: number): number {
  return 17 + version * 4;
}

export interface ResolvedQrOptions {
  errorCorrectionLevel: QrErrorCorrectionLevel;
  quietZone: number;
  minVersion: number;
  maxVersion: number;
}

export function resolveQrOptions(
  options?: QrGenerationOptions,
): ResolvedQrOptions {
  return {
    errorCorrectionLevel:
      options?.errorCorrectionLevel ?? DEFAULT_ERROR_CORRECTION_LEVEL,
    quietZone: options?.quietZone ?? DEFAULT_QUIET_ZONE,
    minVersion: options?.minVersion ?? MIN_QR_VERSION,
    maxVersion: options?.maxVersion ?? MAX_QR_VERSION,
  };
}
