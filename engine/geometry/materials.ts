import * as THREE from "three";
import type { QrCourtyardMaterials, QrSceneModel } from "./geometryTypes";

/** Pure Chinese calligraphy ink tone for calibrated QR dark ('1') modules (L ≈ 28/255). */
export const QR_INK_HEX = "#161D22";

/** Pure Xuan rice-paper tone for calibrated QR light ('0') modules & quiet zone (L ≈ 247/255). */
export const QR_PAPER_HEX = "#FAF7F0";

export function createQrCourtyardMaterials(): QrCourtyardMaterials {
  const litInk = new THREE.MeshStandardMaterial({
    name: "courtyard_ink_slate",
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });

  const unlitInk = new THREE.MeshBasicMaterial({
    name: "qr_ink_unlit",
    color: new THREE.Color(QR_INK_HEX),
    toneMapped: false,
  });

  const litPaper = new THREE.MeshStandardMaterial({
    name: "courtyard_limestone",
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });

  const unlitPaper = new THREE.MeshBasicMaterial({
    name: "qr_paper_unlit",
    color: new THREE.Color(QR_PAPER_HEX),
    toneMapped: false,
  });

  const terraceStone = new THREE.MeshStandardMaterial({
    name: "riverside_terrace_stone",
    color: new THREE.Color("#C7C0B4"),
    roughness: 0.88,
    metalness: 0.03,
    flatShading: true,
  });

  const qrQuietZone = new THREE.MeshBasicMaterial({
    name: "qr_quiet_zone",
    color: new THREE.Color(QR_PAPER_HEX),
    toneMapped: false,
  });

  return {
    litInk,
    unlitInk,
    litPaper,
    unlitPaper,
    terraceStone,
    qrQuietZone,
  };
}

/**
 * Toggles cleanly between:
 * - `qrMode = false`: Full 3D Song-Dynasty riverside courtyard + Pagoda/Blossom Tree.
 * - `qrMode = true`: Razor-sharp Ink-on-Rice-Paper (>14:1 contrast) overhead QR code
 *   with tall sculpture architecture and stone embankment hidden for 0% occlusion.
 */
export function setQrValidationRenderMode(
  model: QrSceneModel,
  qrMode: boolean,
): void {
  model.qrDarkMesh.material = qrMode
    ? model.materials.unlitInk
    : model.materials.litInk;
  model.courtyardBaseMesh.material = qrMode
    ? model.materials.unlitPaper
    : model.materials.litPaper;
  model.sculptureLayer.visible = !qrMode;
  model.terraceRimMesh.visible = !qrMode;
  model.qrQuietZoneMesh.visible = qrMode;
}
