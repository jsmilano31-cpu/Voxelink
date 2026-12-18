import * as THREE from "three";
import type { QrSceneModel } from "@/engine/geometry/geometryTypes";
import type { QrMatrix } from "@/engine/qr/qrTypes";
import type { QrThemeId } from "@/types/editor";

export interface ThemeSculptureResult {
  group: THREE.Group;
  materials: THREE.Material[];
  maxHeight: number;
  /**
   * Optional custom QR dark-cap BufferGeometry (e.g. sloped Pagoda roof caps
   * strictly aligned to QR '1' footprints) that replaces flat pavers for covered cells.
   */
  overrideQrDarkGeometry?: THREE.BufferGeometry;
  /** True when the sculpture is strictly carved to QR '1' cells and stays aligned from above. */
  preservesOverheadQrGeometry?: boolean;
}

export interface ThemeDefinition {
  id: QrThemeId;
  name: string;
  subtitle: string;
  buildSculpture: (params: {
    matrix: QrMatrix;
    moduleSize: number;
    baseHeight: number;
  }) => ThemeSculptureResult;
  getCameraPresets: (bounds: QrSceneModel["bounds"]) => {
    perspective: {
      position: [number, number, number];
      target: [number, number, number];
    };
  };
}
