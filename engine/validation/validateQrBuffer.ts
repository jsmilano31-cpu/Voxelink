import jsQR from "jsqr";
import type { QrRgbaImage } from "@/engine/qr/qrTypes";

export interface QrValidationResult {
  valid: boolean;
  decodedText?: string;
  expectedText: string;
  error?: string;
  resolution: {
    width: number;
    height: number;
  };
  testedResolutions?: Array<{
    width: number;
    height: number;
    valid: boolean;
  }>;
}

/**
 * Validates an RGBA image buffer against the expected QR payload using jsQR.
 * Requires strict dark-on-light contrast (no inversion) and exact string equality.
 */
export function validateQrRgbaBuffer(
  image: Pick<QrRgbaImage, "data" | "width" | "height">,
  expectedText: string,
): QrValidationResult {
  const resolution = { width: image.width, height: image.height };

  if (image.width <= 0 || image.height <= 0) {
    return {
      valid: false,
      expectedText,
      error: "Captured image has invalid dimensions.",
      resolution,
    };
  }

  const expectedByteLength = image.width * image.height * 4;
  if (image.data.length !== expectedByteLength) {
    return {
      valid: false,
      expectedText,
      error: "Captured image buffer size does not match width × height × 4.",
      resolution,
    };
  }

  const decoded = jsQR(image.data, image.width, image.height, {
    inversionAttempts: "dontInvert",
  });

  if (!decoded) {
    return {
      valid: false,
      expectedText,
      error: "No valid QR code could be decoded from the rendered image.",
      resolution,
    };
  }

  if (decoded.data !== expectedText) {
    return {
      valid: false,
      decodedText: decoded.data,
      expectedText,
      error: "Decoded QR payload does not match the input text.",
      resolution,
    };
  }

  return {
    valid: true,
    decodedText: decoded.data,
    expectedText,
    resolution,
  };
}
