import * as THREE from "three";
import { QuadGeometryBuilder } from "@/engine/geometry/quadGeometryBuilder";
import type { QrMatrix } from "@/engine/qr/qrTypes";
import { createCornerStoneLanterns } from "@/engine/themes/pagoda/buildPagodaSculpture";
import { getModuleWorldPosition } from "@/engine/themes/shared/buildQrCourtyard";
import type { ThemeSculptureResult } from "@/engine/themes/themeTypes";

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

function hash01(a: number, b: number, c: number): number {
  const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Appends a sloped/domed quad strictly bounded inside [x0, x1] × [z0, z1]
 * with exact outward CCW normal so overhead orthographic projection matches
 * the exact QR module square.
 */
function addSlopedTopQuad(
  builder: QuadGeometryBuilder,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  y00: number,
  y01: number,
  y11: number,
  y10: number,
  color: THREE.Color,
): void {
  const v0 = new THREE.Vector3(x0, y00, z0);
  const v1 = new THREE.Vector3(x0, y01, z1);
  const v2 = new THREE.Vector3(x1, y11, z1);
  const v3 = new THREE.Vector3(x1, y10, z0);

  const e1 = new THREE.Vector3().subVectors(v1, v0);
  const e2 = new THREE.Vector3().subVectors(v2, v0);
  const normal = new THREE.Vector3().crossVectors(e1, e2).normalize();
  if (normal.y < 0) normal.negate();

  builder.addQuad(
    [v0.x, v0.y, v0.z],
    [v1.x, v1.y, v1.z],
    [v2.x, v2.y, v2.z],
    [v3.x, v3.y, v3.z],
    [normal.x, normal.y, normal.z],
    color,
  );
}

function addSlopedCanopySkirt(
  builder: QuadGeometryBuilder,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  bottomY: number,
  y00: number,
  y01: number,
  y11: number,
  y10: number,
  color: THREE.Color,
): void {
  builder.addQuad(
    [x0, bottomY, z1],
    [x1, bottomY, z1],
    [x1, y11, z1],
    [x0, y01, z1],
    [0, 0, 1],
    color,
  );
  builder.addQuad(
    [x1, bottomY, z0],
    [x0, bottomY, z0],
    [x0, y00, z0],
    [x1, y10, z0],
    [0, 0, -1],
    color,
  );
  builder.addQuad(
    [x1, bottomY, z1],
    [x1, bottomY, z0],
    [x1, y10, z0],
    [x1, y11, z1],
    [1, 0, 0],
    color,
  );
  builder.addQuad(
    [x0, bottomY, z0],
    [x0, bottomY, z1],
    [x0, y01, z1],
    [x0, y00, z0],
    [-1, 0, 0],
    color,
  );
  builder.addBottomFace(x0, x1, bottomY, z0, z1, color);
}

interface CanopyLobe {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  baseY: number;
  peakY: number;
}

/**
 * 5 asymmetrical Song-dynasty bonsai / ancient plum blossom cloud lobes:
 * - High sweeping central crown
 * - Dramatic low right-front bough overhanging the riverside courtyard
 * - Graceful left-front bough
 * - Elevated back-left and back-right clouds
 */
function createTreeLobes(scaleFactor: number): CanopyLobe[] {
  const s = scaleFactor;
  return [
    // Main soaring crown
    { cx: 0.2 * s, cz: -0.3 * s, rx: 4.9 * s, rz: 4.7 * s, baseY: 8.6, peakY: 13.9 },
    // Dramatic sweeping low right-front bough
    { cx: 4.2 * s, cz: 2.6 * s, rx: 4.3 * s, rz: 3.8 * s, baseY: 5.1, peakY: 8.8 },
    // Left-front bough
    { cx: -3.9 * s, cz: 1.9 * s, rx: 4.1 * s, rz: 3.7 * s, baseY: 5.8, peakY: 9.7 },
    // Back-left upper bough
    { cx: -3.3 * s, cz: -3.4 * s, rx: 4.0 * s, rz: 3.7 * s, baseY: 7.4, peakY: 11.4 },
    // Back-right upper bough
    { cx: 3.6 * s, cz: -2.9 * s, rx: 3.9 * s, rz: 3.6 * s, baseY: 7.1, peakY: 10.9 },
  ];
}

function evalCanopySurface(
  x: number,
  z: number,
  lobes: CanopyLobe[],
  baseHeight: number,
): { inCanopy: boolean; topY: number; bottomY: number } {
  let bestTop = -Infinity;
  let bestBottom = Infinity;
  let inCanopy = false;

  for (const lobe of lobes) {
    const dx = (x - lobe.cx) / lobe.rx;
    const dz = (z - lobe.cz) / lobe.rz;
    const r2 = dx * dx + dz * dz;
    if (r2 <= 1.0) {
      inCanopy = true;
      const dome = Math.sqrt(Math.max(0, 1 - r2));
      // Gentle organic blossom-cloud billow wave
      const wave =
        0.38 * Math.sin(x * 0.65 + z * 0.45) +
        0.24 * Math.cos(x * 0.4 - z * 0.72);
      const top =
        baseHeight +
        lobe.baseY +
        (lobe.peakY - lobe.baseY) * Math.pow(dome, 0.72) +
        wave * dome;
      const bottom =
        baseHeight +
        lobe.baseY -
        0.55 * Math.pow(dome, 0.85) +
        wave * 0.25;

      if (top > bestTop) bestTop = top;
      if (bottom < bestBottom) bestBottom = bottom;
    }
  }

  return {
    inCanopy,
    topY: bestTop,
    bottomY: bestBottom,
  };
}

/**
 * Builds an anamorphic / QR-sliced Ancient Plum Blossom Tree (错位古梅):
 *
 * Mirrors the exact QR-aligned craft of the distorted Pagoda:
 * - ONLY `module === 1` cells carry elevated curved plum-blossom canopy domes,
 *   delicate pink/blush faceted undersides, mossy root mounds, and gnarled dark
 *   ink-bark trunk/branch columns — EVERY `module === 0` cell is carved cleanly
 *   open down to the bright Xuan rice-paper courtyard!
 * - From 3/4 riverside view, it reads as a sculptural, painterly Song-dynasty
 *   plum blossom tree hovering gracefully over open gnarled branches.
 * - From straight above (QR POV), the tree's own canopy caps align pixel-perfectly
 *   with the QR matrix without folding away!
 */
export function buildBlossomTreeSculpture(params: {
  matrix: QrMatrix;
  moduleSize: number;
  baseHeight: number;
}): ThemeSculptureResult {
  const { matrix, moduleSize, baseHeight } = params;
  const root = new THREE.Group();
  root.name = "ancient-plum-blossom-tree";

  const halfCell = moduleSize / 2;
  const canopyScale = Math.min(1.06, Math.max(0.86, (matrix.size - 12) / 17));
  const lobes = createTreeLobes(canopyScale);

  // Unified QR '1' top caps (domed plum-canopy tops + corner finder walls + courtyard pavers)
  const qrTopCapsBuilder = new QuadGeometryBuilder(true);
  // Painterly blossom cloud sides/undersides + mossy stones + bark skirt (hidden in locked QR View for zero MSAA bleed)
  const blossomSidesBuilder = new QuadGeometryBuilder(true);

  // Rich deep plum-ink tones for 3D canopy tops so sunlit bird's-eye orbit stays crisp
  // (swapped to pure #11161A unlit ink in calibrated QR View for >17:1 contrast)
  const topCanopyPalette = [
    new THREE.Color("#4F1929"),
    new THREE.Color("#5E2032"),
    new THREE.Color("#421422"),
    new THREE.Color("#692639"),
  ];

  // Painterly Song-dynasty blush/rose/ivory hues on vertical sides & scalloped undersides
  const sideBlossomPalette = [
    new THREE.Color("#F4CBD5"), // Xuan blush petal
    new THREE.Color("#E599AD"), // soft plum pink
    new THREE.Color("#FBF1F3"), // dawn ivory petal
    new THREE.Color("#D47B92"), // warm plum rose
    new THREE.Color("#EEB5C4"), // pastel cherry
  ];

  const inkWall = new THREE.Color("#1C242C");
  const inkCore = new THREE.Color("#222C34");
  const inkPaverA = new THREE.Color("#222B33");
  const inkPaverB = new THREE.Color("#2A3540");
  const mossRockColor = new THREE.Color("#516354");
  const barkColor = new THREE.Color("#332622");

  const blossomSidesMat = new THREE.MeshStandardMaterial({
    name: "tree_blossom_sides",
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.02,
    flatShading: true,
  });

  const barkMat = new THREE.MeshStandardMaterial({
    name: "tree_gnarled_bark",
    color: barkColor,
    roughness: 0.92,
    metalness: 0.03,
    flatShading: true,
  });

  const marbleMat = new THREE.MeshStandardMaterial({
    name: "tree_stone_lantern",
    color: new THREE.Color("#EDE7DC"),
    roughness: 0.85,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    name: "tree_lantern_glow",
    color: new THREE.Color("#FCE7BC"),
    emissive: new THREE.Color("#F4B35B"),
    emissiveIntensity: 0.85,
    roughness: 0.65,
  });

  const slateRoofMat = new THREE.MeshStandardMaterial({
    name: "tree_lantern_cap",
    color: new THREE.Color("#1E2830"),
    roughness: 0.5,
  });

  const materials: THREE.Material[] = [
    blossomSidesMat,
    barkMat,
    marbleMat,
    glowMat,
    slateRoofMat,
  ];

  const trunkSegments: Array<{
    x: number;
    z: number;
    y0: number;
    y1: number;
    rBottom: number;
    rTop: number;
    leanX: number;
    leanZ: number;
  }> = [];

  let maxHeight = baseHeight + 14 * moduleSize;

  for (let row = 0; row < matrix.size; row++) {
    const rowModules = matrix.modules[row];
    for (let col = 0; col < matrix.size; col++) {
      if (rowModules[col] !== 1) continue;

      const { x, z } = getModuleWorldPosition(row, col, matrix.size, moduleSize);
      const x0 = x - halfCell;
      const x1 = x + halfCell;
      const z0 = z - halfCell;
      const z1 = z + halfCell;

      const finderRole = getFinderRole(row, col, matrix.size);
      const centerEval = evalCanopySurface(x, z, lobes, baseHeight);

      // 1. ANAMORPHIC QR-SLICED PLUM BLOSSOM CANOPY (strictly inside QR '1' cells!)
      if (finderRole === "none" && centerEval.inCanopy) {
        const seed = hash01(row, col, 17);
        const topTone =
          topCanopyPalette[Math.floor(seed * topCanopyPalette.length)];
        const sideTone =
          sideBlossomPalette[
            Math.floor(hash01(row, col, 43) * sideBlossomPalette.length)
          ];
        const lowerTone =
          sideBlossomPalette[
            Math.floor(hash01(row, col, 71) * sideBlossomPalette.length)
          ];

        // Evaluate smooth curved dome height at all 4 cell corners (falling back cleanly to centerEval)
        const c00 = evalCanopySurface(x0, z0, lobes, baseHeight);
        const c01 = evalCanopySurface(x0, z1, lobes, baseHeight);
        const c11 = evalCanopySurface(x1, z1, lobes, baseHeight);
        const c10 = evalCanopySurface(x1, z0, lobes, baseHeight);

        const y00 = c00.inCanopy ? c00.topY : centerEval.topY - 0.35;
        const y01 = c01.inCanopy ? c01.topY : centerEval.topY - 0.35;
        const y11 = c11.inCanopy ? c11.topY : centerEval.topY - 0.35;
        const y10 = c10.inCanopy ? c10.topY : centerEval.topY - 0.35;

        const minTopY = Math.min(y00, y01, y11, y10);
        const maxTopY = Math.max(y00, y01, y11, y10);
        if (maxTopY > maxHeight) maxHeight = maxTopY;

        // Top face -> QR dark canopy cap (exact [x0, x1] × [z0, z1] overhead projection!)
        addSlopedTopQuad(
          qrTopCapsBuilder,
          x0,
          x1,
          z0,
          z1,
          y00,
          y01,
          y11,
          y10,
          topTone,
        );

        // Upper pastel blossom cloud body
        const upperBottomY = Math.max(
          centerEval.bottomY,
          minTopY - (1.45 + seed * 0.95) * moduleSize,
        );
        addSlopedCanopySkirt(
          blossomSidesBuilder,
          x0,
          x1,
          z0,
          z1,
          upperBottomY,
          y00,
          y01,
          y11,
          y10,
          sideTone,
        );

        // Delicate slightly-inset hanging blossom tuft underneath (adds lush organic silhouette!)
        if (seed > 0.32) {
          const inset = (0.14 + (seed - 0.32) * 0.14) * moduleSize;
          const tuftDrop = (0.55 + hash01(row, col, 91) * 0.65) * moduleSize;
          const tuftBottom = Math.max(baseHeight + 2.2, upperBottomY - tuftDrop);
          blossomSidesBuilder.addSideWalls(
            x0 + inset,
            x1 - inset,
            tuftBottom,
            upperBottomY,
            z0 + inset,
            z1 - inset,
            lowerTone,
          );
          blossomSidesBuilder.addBottomFace(
            x0 + inset,
            x1 - inset,
            tuftBottom,
            z0 + inset,
            z1 - inset,
            lowerTone,
          );
        }

        // Gnarled dark ink-bark trunk & primary root columns strictly inside central '1' cells
        const distFromTrunk = Math.hypot(x + 0.35, z + 0.2);
        if (distFromTrunk <= 2.35) {
          // Mossy garden rock collar at the base of trunk '1' cells
          const moundTop = baseHeight + (0.65 + (1 - distFromTrunk / 2.4) * 0.55) * moduleSize;
          blossomSidesBuilder.addSideWalls(
            x0 + 0.04,
            x1 - 0.04,
            baseHeight,
            moundTop,
            z0 + 0.04,
            z1 - 0.04,
            mossRockColor,
          );

          // Gnarled tapered trunk column rising cleanly inside this 1×1 footprint up to the canopy
          trunkSegments.push({
            x,
            z,
            y0: moundTop - 0.1,
            y1: upperBottomY + 0.15,
            rBottom: distFromTrunk < 1.2 ? 0.4 : 0.28,
            rTop: distFromTrunk < 1.2 ? 0.26 : 0.18,
            leanX: (seed - 0.5) * 0.08,
            leanZ: (hash01(row, col, 53) - 0.5) * 0.08,
          });
        } else if (distFromTrunk <= 5.1 && seed > 0.72) {
          // Sparse gnarled limb support stubs tucked strictly under outer '1' bough clusters
          const limbStart = Math.max(baseHeight + 2.6, upperBottomY - 2.4);
          trunkSegments.push({
            x,
            z,
            y0: limbStart,
            y1: upperBottomY + 0.1,
            rBottom: 0.14,
            rTop: 0.11,
            leanX: Math.sign(x) * 0.14,
            leanZ: Math.sign(z) * 0.14,
          });
        }

        continue;
      }

      // 2. COURTYARD QR FINDER WALLS & OUTER DARK INK PAVERS
      let height: number;
      let color: THREE.Color;
      if (finderRole === "ring") {
        height = 0.78 * moduleSize;
        color = inkWall;
      } else if (finderRole === "core") {
        height = 0.94 * moduleSize;
        color = inkCore;
      } else {
        const subtleStep = ((row * 7 + col * 13) % 3) * 0.055;
        height = (0.2 + subtleStep) * moduleSize;
        color = (row + col) % 2 === 0 ? inkPaverA : inkPaverB;
      }

      const topY = baseHeight + height;
      qrTopCapsBuilder.addTopFace(x0, x1, topY, z0, z1, color);
      blossomSidesBuilder.addSideWalls(x0, x1, baseHeight, topY, z0, z1, color);
    }
  }

  // Merge painterly blossom cloud sides & undersides
  const blossomSidesGeo = blossomSidesBuilder.build();
  blossomSidesGeo.name = "tree-distorted-canopy-sides";
  const blossomSidesMesh = new THREE.Mesh(blossomSidesGeo, blossomSidesMat);
  blossomSidesMesh.name = "tree-distorted-canopy-sides";
  blossomSidesMesh.castShadow = true;
  blossomSidesMesh.receiveShadow = true;
  root.add(blossomSidesMesh);

  // Build gnarled dark ink-bark trunk & limb columns strictly inside QR '1' cells
  for (const seg of trunkSegments) {
    const h = Math.max(0.4, seg.y1 - seg.y0);
    const trunkMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(seg.rTop, seg.rBottom, h, 7),
      barkMat,
    );
    trunkMesh.position.set(seg.x, seg.y0 + h / 2, seg.z);
    trunkMesh.rotation.set(seg.leanZ, 0, seg.leanX);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    root.add(trunkMesh);
  }

  // Three corner stone lanterns tucked strictly inside the 3 QR finder centers
  root.add(
    createCornerStoneLanterns(
      matrix,
      moduleSize,
      baseHeight,
      marbleMat,
      glowMat,
      slateRoofMat,
    ),
  );

  const overrideQrDarkGeometry = qrTopCapsBuilder.build();
  overrideQrDarkGeometry.name = "qr-ink-modules";

  return {
    group: root,
    materials,
    maxHeight,
    overrideQrDarkGeometry,
    preservesOverheadQrGeometry: true,
  };
}
