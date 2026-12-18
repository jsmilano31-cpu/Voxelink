import * as THREE from "three";
import { createQrCourtyardMaterials } from "@/engine/geometry/materials";
import type { QrCourtyardMaterials } from "@/engine/geometry/geometryTypes";
import { QuadGeometryBuilder } from "@/engine/geometry/quadGeometryBuilder";
import type { QrMatrix } from "@/engine/qr/qrTypes";

export const TERRACE_TOP_Y = 0.9;
export const TERRACE_BASE_Y = -2.1;

/**
 * Deterministic matrix-to-world coordinate mapping.
 * - col 0 -> -X (left), col (size - 1) -> +X (right)
 * - row 0 -> -Z (top),  row (size - 1) -> +Z (bottom)
 */
export function getModuleWorldPosition(
  row: number,
  col: number,
  matrixSize: number,
  moduleSize: number,
): { x: number; z: number } {
  const halfOffset = (matrixSize - 1) / 2;
  return {
    x: (col - halfOffset) * moduleSize,
    z: (row - halfOffset) * moduleSize,
  };
}

export function getTotalBoardSpan(
  matrixSize: number,
  quietZone: number,
  moduleSize: number,
): number {
  return (matrixSize + quietZone * 2) * moduleSize;
}

/** Identifies whether (row, col) belongs to one of the 3 7×7 QR finder squares. */
function getFinderRole(
  row: number,
  col: number,
  size: number,
): "none" | "ring" | "core" {
  const checkCorner = (r0: number, c0: number): "none" | "ring" | "core" => {
    const dr = row - r0;
    const dc = col - c0;
    if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return "none";
    if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return "core";
    if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return "ring";
    return "none";
  };

  const tl = checkCorner(0, 0);
  if (tl !== "none") return tl;
  const tr = checkCorner(0, size - 7);
  if (tr !== "none") return tr;
  return checkCorner(size - 7, 0);
}

export interface BuiltQrCourtyard {
  qrLayer: THREE.Group;
  qrDarkMesh: THREE.Mesh;
  courtyardBaseMesh: THREE.Mesh;
  terraceRimMesh: THREE.Mesh;
  qrQuietZoneMesh: THREE.Mesh;
  materials: QrCourtyardMaterials;
  matrixSpan: number;
  totalSpan: number;
  baseHeight: number;
}

/**
 * Builds the shared precision Song-Dynasty riverside stone courtyard & QR layer:
 * - Light ('0') cells: warm pale limestone courtyard pavers (pure #FAF7F0 in QR mode).
 * - Dark ('1') cells: crisp dark ink-slate pavers & carved Chinese garden walls
 *   on the 3 corner 7×7 finder squares (pure #161D22 in QR mode -> >14.5:1 contrast).
 * - Stepped stone riverside embankment descending smoothly into the misty river.
 */
export function buildQrCourtyard(
  matrix: QrMatrix,
  moduleSize = 1,
): BuiltQrCourtyard {
  const matrixSpan = matrix.size * moduleSize;
  const totalSpan = getTotalBoardSpan(matrix.size, matrix.quietZone, moduleSize);
  const baseHeight = TERRACE_TOP_Y * moduleSize;
  const halfCell = moduleSize / 2;
  const halfMatrix = matrixSpan / 2;
  const halfTotal = totalSpan / 2;

  const darkBuilder = new QuadGeometryBuilder(true);
  const paperBuilder = new QuadGeometryBuilder(true);

  const inkPaverA = new THREE.Color("#222B33");
  const inkPaverB = new THREE.Color("#29343E");
  const inkWall = new THREE.Color("#1E262E");
  const inkCore = new THREE.Color("#243038");

  const stoneLight = new THREE.Color("#F4EFE5");
  const stoneWarm = new THREE.Color("#ECE5D8");

  for (let row = 0; row < matrix.size; row++) {
    const rowModules = matrix.modules[row];
    for (let col = 0; col < matrix.size; col++) {
      const val = rowModules[col];
      const { x, z } = getModuleWorldPosition(row, col, matrix.size, moduleSize);
      const x0 = x - halfCell;
      const x1 = x + halfCell;
      const z0 = z - halfCell;
      const z1 = z + halfCell;

      // Subtle architectural stone paving grid across every module cell.
      const isAltPaver = ((row >> 1) + (col >> 1)) % 2 === 0;
      paperBuilder.addTopFace(
        x0,
        x1,
        baseHeight,
        z0,
        z1,
        isAltPaver ? stoneLight : stoneWarm,
      );

      if (val !== 1) continue;

      const finderRole = getFinderRole(row, col, matrix.size);
      let height: number;
      let color: THREE.Color;

      if (finderRole === "ring") {
        // Traditional carved dark-slate corner garden enclosure wall
        height = 0.78 * moduleSize;
        color = inkWall;
      } else if (finderRole === "core") {
        // Raised dark stone garden pedestal at center of each finder courtyard
        height = 0.94 * moduleSize;
        color = inkCore;
      } else {
        // Clean, restrained architectural dark-ink courtyard pavers
        const subtleStep = ((row * 7 + col * 13) % 3) * 0.055;
        height = (0.2 + subtleStep) * moduleSize;
        color = (row + col) % 2 === 0 ? inkPaverA : inkPaverB;
      }

      const topY = baseHeight + height;
      darkBuilder.addTopFace(x0, x1, topY, z0, z1, color);
      darkBuilder.addSideWalls(x0, x1, baseHeight, topY, z0, z1, color);
    }
  }

  // Stepped riverside stone embankment (须弥座-style pier descending into river water)
  const rimBuilder = new QuadGeometryBuilder(false);
  const lipWidth = 1.05 * moduleSize;
  const halfLip = halfMatrix + lipWidth;
  const lipBottom = baseHeight - 0.55 * moduleSize;
  const halfPier = halfMatrix + 0.65 * moduleSize;
  const pierBottom = TERRACE_BASE_Y * moduleSize;

  // Upper carved stone terrace curb (4 strips framing the QR courtyard)
  const curbTop = baseHeight + 0.14 * moduleSize;
  rimBuilder.addTopFace(-halfLip, halfLip, curbTop, -halfLip, -halfMatrix);
  rimBuilder.addTopFace(-halfLip, halfLip, curbTop, halfMatrix, halfLip);
  rimBuilder.addTopFace(-halfLip, -halfMatrix, curbTop, -halfMatrix, halfMatrix);
  rimBuilder.addTopFace(halfMatrix, halfLip, curbTop, -halfMatrix, halfMatrix);
  rimBuilder.addSideWalls(-halfLip, halfLip, lipBottom, curbTop, -halfLip, halfLip);
  rimBuilder.addBottomFace(-halfLip, halfLip, lipBottom, -halfLip, halfLip);

  // Lower stone foundation wall descending smoothly into the misty river
  rimBuilder.addSideWalls(-halfPier, halfPier, pierBottom, lipBottom, -halfPier, halfPier);
  rimBuilder.addBottomFace(-halfPier, halfPier, pierBottom, -halfPier, halfPier);

  // Pure Xuan rice-paper quiet-zone border frame (visible strictly in QR View & capture)
  const quietBuilder = new QuadGeometryBuilder(false);
  if (totalSpan > matrixSpan) {
    quietBuilder.addTopFace(-halfTotal, halfTotal, baseHeight, -halfTotal, -halfMatrix);
    quietBuilder.addTopFace(-halfTotal, halfTotal, baseHeight, halfMatrix, halfTotal);
    quietBuilder.addTopFace(-halfTotal, -halfMatrix, baseHeight, -halfMatrix, halfMatrix);
    quietBuilder.addTopFace(halfMatrix, halfTotal, baseHeight, -halfMatrix, halfMatrix);
  }

  const materials = createQrCourtyardMaterials();

  const qrDarkGeo = darkBuilder.build();
  qrDarkGeo.name = "qr-ink-modules";
  const qrDarkMesh = new THREE.Mesh(qrDarkGeo, materials.litInk);
  qrDarkMesh.name = "qr-ink-modules";
  qrDarkMesh.castShadow = true;
  qrDarkMesh.receiveShadow = true;

  const courtyardGeo = paperBuilder.build();
  courtyardGeo.name = "courtyard-limestone";
  const courtyardBaseMesh = new THREE.Mesh(courtyardGeo, materials.litPaper);
  courtyardBaseMesh.name = "courtyard-limestone";
  courtyardBaseMesh.receiveShadow = true;

  const rimGeo = rimBuilder.build();
  rimGeo.name = "riverside-terrace-rim";
  const terraceRimMesh = new THREE.Mesh(rimGeo, materials.terraceStone);
  terraceRimMesh.name = "riverside-terrace-rim";
  terraceRimMesh.castShadow = true;
  terraceRimMesh.receiveShadow = true;

  const quietGeo = quietBuilder.build();
  quietGeo.name = "qr-quiet-zone";
  const qrQuietZoneMesh = new THREE.Mesh(quietGeo, materials.qrQuietZone);
  qrQuietZoneMesh.name = "qr-quiet-zone";
  qrQuietZoneMesh.visible = false;

  const qrLayer = new THREE.Group();
  qrLayer.name = "qr-courtyard-layer";
  qrLayer.add(terraceRimMesh, courtyardBaseMesh, qrQuietZoneMesh, qrDarkMesh);

  return {
    qrLayer,
    qrDarkMesh,
    courtyardBaseMesh,
    terraceRimMesh,
    qrQuietZoneMesh,
    materials,
    matrixSpan,
    totalSpan,
    baseHeight,
  };
}
