import * as THREE from "three";
import type { QrSceneModel } from "@/engine/geometry/geometryTypes";
import type { QrMatrix } from "@/engine/qr/qrTypes";
import type { QrThemeId } from "@/types/editor";
import { getQrTheme } from "./registry";
import { buildQrCourtyard } from "./shared/buildQrCourtyard";

export interface BuildQrSceneOptions {
  themeId?: QrThemeId;
  moduleSize?: number;
}

/**
 * Composes the precision Ink-on-Rice-Paper QR Courtyard Base (`qrLayer`)
 * together with the selected high-craft 3D architectural/botanical sculpture
 * (`sculptureLayer`: QR-sliced distorted Pagoda or Ancient Plum Blossom Tree).
 */
export function buildQrSceneModel(
  matrix: QrMatrix,
  options?: BuildQrSceneOptions,
): QrSceneModel {
  const themeId: QrThemeId = options?.themeId ?? "pagoda";
  const moduleSize = options?.moduleSize ?? 1;
  const theme = getQrTheme(themeId);

  const courtyard = buildQrCourtyard(matrix, moduleSize);
  const sculpture = theme.buildSculpture({
    matrix,
    moduleSize,
    baseHeight: courtyard.baseHeight,
  });

  // When a theme provides its own QR-aligned dark roof/cap geometry (e.g. the
  // distorted Pagoda whose sloped flying eaves strictly cap QR '1' cells),
  // swap it cleanly onto qrDarkMesh so overhead QR View & jsQR use the exact roofs!
  if (sculpture.overrideQrDarkGeometry) {
    courtyard.qrDarkMesh.geometry.dispose();
    courtyard.qrDarkMesh.geometry = sculpture.overrideQrDarkGeometry;
  }

  const sculptureLayer = new THREE.Group();
  sculptureLayer.name = `sculpture-${theme.id}`;
  sculptureLayer.add(sculpture.group);

  const group = new THREE.Group();
  group.name = `voxelink-${theme.id}`;
  group.add(courtyard.qrLayer, sculptureLayer);

  return {
    group,
    qrLayer: courtyard.qrLayer,
    sculptureLayer,
    qrMatrix: matrix,
    themeId: theme.id,
    bounds: {
      width: courtyard.totalSpan,
      height: Math.max(sculpture.maxHeight, courtyard.baseHeight + 2),
      depth: courtyard.totalSpan,
      matrixSpan: courtyard.matrixSpan,
      baseHeight: courtyard.baseHeight,
    },
    materials: courtyard.materials,
    qrDarkMesh: courtyard.qrDarkMesh,
    courtyardBaseMesh: courtyard.courtyardBaseMesh,
    terraceRimMesh: courtyard.terraceRimMesh,
    qrQuietZoneMesh: courtyard.qrQuietZoneMesh,
    sculptureMaterials: sculpture.materials,
    preservesOverheadQrGeometry: Boolean(sculpture.preservesOverheadQrGeometry),
    generatedAt: Date.now(),
  };
}
