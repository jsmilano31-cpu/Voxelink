import type * as THREE from "three";
import type { GeneratedModel } from "@/engine/geometry/geometryTypes";
import {
  captureQrViewFromScene,
  type CaptureQrViewOptions,
} from "./captureQrView";
import {
  validateQrRgbaBuffer,
  type QrValidationResult,
} from "./validateQrBuffer";

/**
 * Captures the actual 3D WebGL overhead render of the generated voxel sculpture
 * and decodes it with jsQR, returning Valid only when the decoded text matches
 * the exact expected payload.
 */
export function validateRendered3dQr(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  model: GeneratedModel,
  options?: CaptureQrViewOptions,
): QrValidationResult {
  try {
    const captured = captureQrViewFromScene(gl, scene, model, options);
    return validateQrRgbaBuffer(captured, model.qrMatrix.payload);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to capture overhead 3D QR render for validation.";
    return {
      valid: false,
      expectedText: model.qrMatrix.payload,
      error: message,
      resolution: { width: 0, height: 0 },
    };
  }
}

/**
 * Multi-resolution 3D overhead QR verification (Section 10):
 * captures and decodes the live Three.js scene across multiple integer
 * pixels-per-module scales (default 8x and 16x), succeeding only if every
 * tested capture decodes to the exact expected payload.
 */
export function validateRendered3dQrMultiRes(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  model: GeneratedModel,
  scales: readonly number[] = [8, 16],
): QrValidationResult {
  const results = scales.map((pixelsPerModule) =>
    validateRendered3dQr(gl, scene, model, { pixelsPerModule }),
  );

  const testedResolutions = results.map((r) => ({
    width: r.resolution.width,
    height: r.resolution.height,
    valid: r.valid,
  }));

  const firstFailure = results.find((r) => !r.valid);
  const primary = results[results.length - 1] ?? results[0];

  if (firstFailure) {
    return {
      ...firstFailure,
      valid: false,
      testedResolutions,
    };
  }

  return {
    ...primary,
    valid: true,
    testedResolutions,
  };
}
