import type { ModelBounds } from "@/engine/geometry/geometryTypes";
import type { CameraPreset } from "./cameraMath";

export interface SceneCameraPresets {
  creature: CameraPreset;
  side: CameraPreset;
  qr: CameraPreset;
}

/**
 * Computes responsive camera presets scaled to the active sculpture's bounds.
 */
export function getSceneCameraPresets(bounds: ModelBounds): SceneCameraPresets {
  const span = Math.max(bounds.width, bounds.depth);
  const centerY = Math.max(bounds.height * 0.32, bounds.baseHeight);

  return {
    creature: {
      position: [span * 0.72, span * 0.52, span * 0.88],
      target: [0, centerY, 0],
      up: [0, 1, 0],
      projection: "perspective",
    },
    side: {
      position: [span * 1.18, Math.max(bounds.height * 0.55, span * 0.16), 0],
      target: [0, centerY, 0],
      up: [0, 1, 0],
      projection: "perspective",
    },
    qr: {
      position: [0, Math.max(bounds.height + 24, span), 0],
      target: [0, 0, 0],
      up: [0, 0, -1],
      projection: "orthographic",
    },
  };
}
