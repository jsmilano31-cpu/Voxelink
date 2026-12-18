import type { ModelBounds } from "@/engine/geometry/geometryTypes";

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
  up?: [number, number, number];
  projection: "perspective" | "orthographic";
}

export interface OrthographicFrustum {
  left: number;
  right: number;
  top: number;
  bottom: number;
  near: number;
  far: number;
  position: [number, number, number];
  target: [number, number, number];
  up: [number, number, number];
}

/**
 * Computes an exact orthographic camera frustum centered on the QR matrix +
 * quiet zone with camera.up = (0, 0, -1), guaranteeing upright, non-mirrored
 * QR projection with zero perspective distortion.
 */
export function computeQrOrthographicFrustum(
  bounds: Pick<ModelBounds, "width" | "height" | "depth">,
  aspect = 1,
  paddingFactor = 1.0,
): OrthographicFrustum {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const boardSpan = Math.max(bounds.width, bounds.depth) * paddingFactor;
  const halfSpan = boardSpan / 2;

  let halfW = halfSpan;
  let halfH = halfSpan;
  if (safeAspect >= 1) {
    halfW = halfSpan * safeAspect;
  } else {
    halfH = halfSpan / safeAspect;
  }

  const cameraY = Math.max(bounds.height + 24, boardSpan);

  return {
    left: -halfW,
    right: halfW,
    top: halfH,
    bottom: -halfH,
    near: 0.1,
    far: cameraY + 40,
    position: [0, cameraY, 0],
    target: [0, 0, 0],
    up: [0, 0, -1],
  };
}
