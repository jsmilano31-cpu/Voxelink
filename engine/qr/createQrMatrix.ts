import { qrInputSchema } from "@/schemas/editorSettingsSchema";
import { generateQrMatrixWithAdapter } from "./qrAdapter";
import { resolveQrOptions } from "./qrOptions";
import {
  QrGenerationError,
  type QrGenerationOptions,
  type QrMatrix,
} from "./qrTypes";

/**
 * Public engine entrypoint: validates payload & options, then generates a
 * deterministic QR matrix with minimum Version 3 (29x29) enforcement.
 * Never mutates or silently replaces user input.
 */
export function createQrMatrix(
  payload: string,
  options?: QrGenerationOptions,
): QrMatrix {
  const resolved = resolveQrOptions(options);
  const parsed = qrInputSchema.safeParse({
    payload,
    errorCorrectionLevel: resolved.errorCorrectionLevel,
    quietZone: resolved.quietZone,
    minVersion: resolved.minVersion,
    maxVersion: resolved.maxVersion,
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const isPayloadError = firstIssue?.path[0] === "payload";
    throw new QrGenerationError(
      isPayloadError ? "INVALID_PAYLOAD" : "INVALID_OPTIONS",
      firstIssue?.message ?? "Invalid QR generation settings.",
    );
  }

  return generateQrMatrixWithAdapter(parsed.data.payload, {
    errorCorrectionLevel: parsed.data.errorCorrectionLevel,
    quietZone: parsed.data.quietZone,
    minVersion: parsed.data.minVersion,
    maxVersion: parsed.data.maxVersion,
  });
}
