import type * as THREE from "three";
import type { QrMatrix } from "@/engine/qr/qrTypes";
import type { QrThemeId } from "@/types/editor";

export interface ModelBounds {
  /** Total QR board width including quiet zone (along X). */
  width: number;
  /** Maximum height of generated 3D sculpture (along Y). */
  height: number;
  /** Total QR board depth including quiet zone (along Z). */
  depth: number;
  /** Active QR matrix span excluding quiet zone. */
  matrixSpan: number;
  /** Courtyard top elevation (along Y). */
  baseHeight: number;
}

export interface QrCourtyardMaterials {
  litInk: THREE.MeshStandardMaterial;
  unlitInk: THREE.MeshBasicMaterial;
  litPaper: THREE.MeshStandardMaterial;
  unlitPaper: THREE.MeshBasicMaterial;
  terraceStone: THREE.MeshStandardMaterial;
  qrQuietZone: THREE.MeshBasicMaterial;
}

export interface QrSceneModel {
  group: THREE.Group;
  /** Always-exact QR courtyard base layer. */
  qrLayer: THREE.Group;
  /** High-craft 3D Pagoda or Plum Blossom Tree sculpture layer (folds away cleanly in QR view). */
  sculptureLayer: THREE.Group;
  qrMatrix: QrMatrix;
  themeId: QrThemeId;
  bounds: ModelBounds;
  materials: QrCourtyardMaterials;
  qrDarkMesh: THREE.Mesh;
  courtyardBaseMesh: THREE.Mesh;
  terraceRimMesh: THREE.Mesh;
  qrQuietZoneMesh: THREE.Mesh;
  /** Extra materials owned by the 3D sculpture for guaranteed disposal. */
  sculptureMaterials: THREE.Material[];
  /**
   * True when the 3D sculpture itself is strictly carved along QR '1' cells
   * (e.g. distorted Pagoda) so it aligns directly from above without folding away.
   */
  preservesOverheadQrGeometry: boolean;
  generatedAt: number;
}

/** Alias kept for compatibility with shared camera/validation/export interfaces. */
export type GeneratedModel = QrSceneModel;
