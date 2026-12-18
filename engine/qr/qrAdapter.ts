import QRCode from "qrcode";
import { qrVersionToSize, type ResolvedQrOptions } from "./qrOptions";
import { QrGenerationError, type QrMatrix, type QrModule } from "./qrTypes";

/**
 * Isolated adapter around the `qrcode` library.
 * No React components or geometry builders should import `qrcode` directly.
 */
export function generateQrMatrixWithAdapter(
  payload: string,
  options: ResolvedQrOptions,
): QrMatrix {
  if (options.minVersion > options.maxVersion) {
    throw new QrGenerationError(
      "INVALID_OPTIONS",
      `Minimum QR version (${options.minVersion}) cannot exceed maximum QR version (${options.maxVersion}).`,
    );
  }

  let initialQr: ReturnType<typeof QRCode.create>;
  try {
    initialQr = QRCode.create(payload, {
      errorCorrectionLevel: options.errorCorrectionLevel,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to encode QR payload.";
    if (message.toLowerCase().includes("too big") || message.toLowerCase().includes("amount of data")) {
      throw new QrGenerationError(
        "PAYLOAD_TOO_LONG",
        `Payload exceeds QR capacity at error correction level ${options.errorCorrectionLevel}. Try shortening the input or lowering error correction.`,
      );
    }
    throw new QrGenerationError("ADAPTER_ERROR", message);
  }

  const requiredVersion = initialQr.version;
  if (requiredVersion > options.maxVersion) {
    const maxGrid = qrVersionToSize(options.maxVersion);
    throw new QrGenerationError(
      "PAYLOAD_TOO_LONG",
      `Payload requires QR Version ${requiredVersion}, exceeding the maximum Version ${options.maxVersion} (${maxGrid}×${maxGrid}) for 3D voxel legibility. Try shortening the text or lowering error correction.`,
    );
  }

  const targetVersion = Math.max(requiredVersion, options.minVersion);

  let finalQr = initialQr;
  if (targetVersion !== requiredVersion) {
    try {
      finalQr = QRCode.create(payload, {
        errorCorrectionLevel: options.errorCorrectionLevel,
        version: targetVersion,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : `Failed to generate QR matrix at Version ${targetVersion}.`;
      throw new QrGenerationError("ADAPTER_ERROR", message);
    }
  }

  const size = finalQr.modules.size;
  const expectedSize = qrVersionToSize(finalQr.version);
  if (size !== expectedSize) {
    throw new QrGenerationError(
      "ADAPTER_ERROR",
      `Unexpected QR matrix dimension ${size} for Version ${finalQr.version} (expected ${expectedSize}).`,
    );
  }

  const modules: QrModule[][] = Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col): QrModule =>
      finalQr.modules.get(row, col) ? 1 : 0,
    ),
  );

  return {
    size,
    version: finalQr.version,
    modules,
    payload,
    quietZone: options.quietZone,
    errorCorrectionLevel: options.errorCorrectionLevel,
  };
}
