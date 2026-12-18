import * as THREE from "three";
import { QuadGeometryBuilder } from "@/engine/geometry/quadGeometryBuilder";
import type { QrMatrix } from "@/engine/qr/qrTypes";
import { getModuleWorldPosition } from "@/engine/themes/shared/buildQrCourtyard";
import type { ThemeSculptureResult } from "@/engine/themes/themeTypes";

/** Helper: evaluates whether (row, col) is inside one of the 3 QR 7×7 finder corners. */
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

/**
 * Appends a sloped quad (4 vertices with arbitrary corner heights y00..y10)
 * using exact outward CCW normals so every QR-sliced roof tile follows the
 * continuous curved flying-eave Pagoda silhouette while projecting to the exact
 * [x0, x1] × [z0, z1] QR square from straight above!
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

/** Appends 4 vertical walls from flat bottomY up to sloped roof corner heights y00..y10. */
function addSlopedRoofSkirt(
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
  // Front (+Z): (x0, z1) -> (x1, z1)
  builder.addQuad(
    [x0, bottomY, z1],
    [x1, bottomY, z1],
    [x1, y11, z1],
    [x0, y01, z1],
    [0, 0, 1],
    color,
  );
  // Back (-Z): (x1, z0) -> (x0, z0)
  builder.addQuad(
    [x1, bottomY, z0],
    [x0, bottomY, z0],
    [x0, y00, z0],
    [x1, y10, z0],
    [0, 0, -1],
    color,
  );
  // Right (+X): (x1, z1) -> (x1, z0)
  builder.addQuad(
    [x1, bottomY, z1],
    [x1, bottomY, z0],
    [x1, y10, z0],
    [x1, y11, z1],
    [1, 0, 0],
    color,
  );
  // Left (-X): (x0, z0) -> (x0, z1)
  builder.addQuad(
    [x0, bottomY, z0],
    [x0, bottomY, z1],
    [x0, y01, z1],
    [x0, y00, z0],
    [-1, 0, 0],
    color,
  );
  // Closed underside soffit
  builder.addBottomFace(x0, x1, bottomY, z0, z1, color);
}

/**
 * Evaluates the continuous sweeping curved Song-dynasty Pagoda roof surface
 * at world coordinate (x, z) for the lower tier (d in [3.2, 8.2]) and upper
 * tier (d <= 4.2), including authentic upturned corner flying eaves (飞檐翘角).
 */
function evalLowerRoofY(x: number, z: number, baseHeight: number): number {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  const d = Math.max(ax, az);
  const t = THREE.MathUtils.clamp((d - 3.0) / 5.0, 0, 1);

  // Corner proximity: 1 along the 4 diagonal corners, 0 along cardinal midlines
  const minAxis = Math.min(ax, az);
  const cornerRatio = d > 0.01 ? Math.pow(minAxis / d, 1.8) : 0;

  // Concave slope dropping from y=7.65 down to y=5.15, then sweeping UPWARD at corners!
  const concaveSlope = 2.6 * Math.pow(1 - t, 1.65);
  const liftT = Math.max(0, (t - 0.56) / 0.44);
  const cornerLift = 1.45 * Math.pow(liftT, 1.9) * (0.18 + 0.82 * cornerRatio);

  return baseHeight + 5.15 + concaveSlope + cornerLift;
}

function evalUpperRoofY(x: number, z: number, baseHeight: number): number {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  const d = Math.max(ax, az);
  const t = THREE.MathUtils.clamp(d / 4.6, 0, 1);

  const minAxis = Math.min(ax, az);
  const cornerRatio = d > 0.01 ? Math.pow(minAxis / d, 1.85) : 0;

  // Steep concave upper crown rising to y = baseHeight + 14.3 with dramatic upturned eaves
  const concavePeak = 4.2 * Math.pow(1 - t, 1.55);
  const liftT = Math.max(0, (t - 0.58) / 0.42);
  const cornerLift = 1.25 * Math.pow(liftT, 1.9) * (0.2 + 0.8 * cornerRatio);

  return baseHeight + 10.1 + concavePeak + cornerLift;
}

/**
 * Adds three square corner stone lanterns strictly inside the center dark cell
 * of the three 7×7 QR finder patterns (kept inside the 1×1 footprint!).
 */
export function createCornerStoneLanterns(
  matrix: QrMatrix,
  moduleSize: number,
  baseHeight: number,
  stoneMat: THREE.Material,
  glowMat: THREE.Material,
  roofMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  group.name = "corner-stone-lanterns";

  const finderCenters: Array<[number, number]> = [
    [3, 3],
    [3, matrix.size - 4],
    [matrix.size - 4, 3],
  ];

  const baseY = baseHeight + 0.94 * moduleSize;

  for (const [row, col] of finderCenters) {
    const { x, z } = getModuleWorldPosition(row, col, matrix.size, moduleSize);
    const lantern = new THREE.Group();
    lantern.position.set(x, baseY, z);

    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.88, 0.42),
      stoneMat,
    );
    post.position.y = 0.44;
    post.castShadow = true;

    const lampBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.46, 0.54),
      glowMat,
    );
    lampBox.position.y = 1.12;

    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 0.42, 4),
      roofMat,
    );
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 1.56;
    cap.castShadow = true;

    lantern.add(post, lampBox, cap);
    group.add(lantern);
  }

  return group;
}

/**
 * Builds an anamorphic / QR-distorted Song-Dynasty Riverside Pagoda (错位水榭塔):
 *
 * Every architectural element is strictly sliced along the live QR matrix:
 * - ONLY `module === 1` cells carry curved flying-eave roof caps, vermilion
 *   pillars, marble dais blocks, dark timber beams, and glowing amber lattice
 *   chambers — EVERY `module === 0` cell is carved cleanly open down to the
 *   bright Xuan rice-paper courtyard!
 * - From 3/4 riverside view, it reads as a dramatic, avant-garde distorted
 *   Chinese Pagoda with sweeping concave upturned roofs and warm glowing chambers.
 * - From straight above (QR POV), the Pagoda's own dark glazed roof caps align
 *   directly with the QR matrix with 0% occlusion — no folding needed!
 */
export function buildPagodaSculpture(params: {
  matrix: QrMatrix;
  moduleSize: number;
  baseHeight: number;
}): ThemeSculptureResult {
  const { matrix, moduleSize, baseHeight } = params;
  const root = new THREE.Group();
  root.name = "riverside-tea-pagoda";

  const halfCell = moduleSize / 2;

  // All QR '1' top caps (curved Pagoda roof caps + finder walls + courtyard pavers)
  // are unified into one geometry so overhead QR View & jsQR capture are 100% exact!
  const qrTopCapsBuilder = new QuadGeometryBuilder(true);
  // Structural vertical walls & undersides of the distorted Pagoda (hidden in locked QR View for zero MSAA bleed)
  const archBodyBuilder = new QuadGeometryBuilder(true);
  // Warm glowing shoji/rice-paper lattice chambers inside upper Pagoda '1' cells
  const glowChamberBuilder = new QuadGeometryBuilder(true);

  const inkRoofA = new THREE.Color("#1E2830");
  const inkRoofB = new THREE.Color("#25313B");
  const inkWall = new THREE.Color("#1C242C");
  const inkPaverA = new THREE.Color("#222B33");
  const inkPaverB = new THREE.Color("#2A3540");

  const marbleColor = new THREE.Color("#EAE3D7");
  const vermilionColor = new THREE.Color("#8F2622");
  const darkTimberColor = new THREE.Color("#33251F");
  const roofUnderColor = new THREE.Color("#263038");
  const warmGlowColor = new THREE.Color("#FCE5B6");

  const vermilionColMat = new THREE.MeshStandardMaterial({
    name: "pagoda_vermilion_columns",
    color: new THREE.Color("#8F2622"),
    roughness: 0.52,
    metalness: 0.08,
  });

  const archBodyMat = new THREE.MeshStandardMaterial({
    name: "pagoda_architecture_sides",
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.08,
    flatShading: true,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    name: "pagoda_paper_lantern_glow",
    color: new THREE.Color("#FCE7BC"),
    emissive: new THREE.Color("#F4B35B"),
    emissiveIntensity: 0.9,
    roughness: 0.62,
  });

  const silkLanternMat = new THREE.MeshStandardMaterial({
    name: "pagoda_red_lantern",
    color: new THREE.Color("#C43028"),
    emissive: new THREE.Color("#E85D32"),
    emissiveIntensity: 0.62,
    roughness: 0.45,
  });

  const bronzeGoldMat = new THREE.MeshStandardMaterial({
    name: "pagoda_gilded_bronze",
    color: new THREE.Color("#C79A3F"),
    roughness: 0.32,
    metalness: 0.76,
  });

  const marbleMat = new THREE.MeshStandardMaterial({
    name: "pagoda_stone_lantern",
    color: new THREE.Color("#EDE7DC"),
    roughness: 0.85,
  });

  const slateRoofMat = new THREE.MeshStandardMaterial({
    name: "pagoda_lantern_cap",
    color: new THREE.Color("#1E2830"),
    roughness: 0.5,
  });

  const materials: THREE.Material[] = [
    vermilionColMat,
    archBodyMat,
    glowMat,
    silkLanternMat,
    bronzeGoldMat,
    marbleMat,
    slateRoofMat,
  ];

  // Track candidate pillar & lantern positions strictly inside QR '1' cells
  const pillarSpecs: Array<{ x: number; z: number; y0: number; y1: number }> = [];
  const lanternSpecs: Array<{ x: number; z: number; hangY: number }> = [];
  let spireCell: { x: number; z: number; topY: number; dist: number } | null =
    null;

  let maxHeight = baseHeight + 14.5 * moduleSize;

  // Pagoda footprint bounds scaled gracefully to QR matrix size (leaving finder corners untouched)
  const lowerHalfSpan = Math.min(7.6, Math.floor((matrix.size - 14) / 2) + 0.5);
  const upperHalfSpan = Math.min(4.4, lowerHalfSpan * 0.58);
  const daisHalfSpan = Math.min(5.6, lowerHalfSpan * 0.74);

  for (let row = 0; row < matrix.size; row++) {
    const rowModules = matrix.modules[row];
    for (let col = 0; col < matrix.size; col++) {
      if (rowModules[col] !== 1) continue;

      const { x, z } = getModuleWorldPosition(row, col, matrix.size, moduleSize);
      const x0 = x - halfCell;
      const x1 = x + halfCell;
      const z0 = z - halfCell;
      const z1 = z + halfCell;

      const d = Math.max(Math.abs(x), Math.abs(z));
      const finderRole = getFinderRole(row, col, matrix.size);
      const roofTone = (row + col) % 2 === 0 ? inkRoofA : inkRoofB;

      // 1. UPPER PAGODA TIER (central square crown, d <= upperHalfSpan)
      if (finderRole === "none" && d <= upperHalfSpan) {
        // Compute exact sloped upper flying-eave roof height at all 4 cell corners
        const y00 = evalUpperRoofY(x0, z0, baseHeight);
        const y01 = evalUpperRoofY(x0, z1, baseHeight);
        const y11 = evalUpperRoofY(x1, z1, baseHeight);
        const y10 = evalUpperRoofY(x1, z0, baseHeight);
        const minRoofY = Math.min(y00, y01, y11, y10);
        const maxRoofY = Math.max(y00, y01, y11, y10);
        if (maxRoofY > maxHeight) maxHeight = maxRoofY;

        // Top face -> QR dark ink roof cap!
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
          roofTone,
        );

        // Roof slab thickness & overhanging dark timber soffit
        const roofBottomY = minRoofY - 0.68 * moduleSize;
        addSlopedRoofSkirt(
          archBodyBuilder,
          x0,
          x1,
          z0,
          z1,
          roofBottomY,
          y00,
          y01,
          y11,
          y10,
          roofUnderColor,
        );

        // Inner glowing rice-paper lattice pavilion chamber (d <= 2.75)
        if (d <= 2.75) {
          const chamberBottomY = baseHeight + 6.95 * moduleSize;
          const chamberTopY = roofBottomY - 0.05;
          const inset = 0.08 * moduleSize;

          // Warm glowing lattice core (inset slightly inside the 1×1 module)
          glowChamberBuilder.addSideWalls(
            x0 + inset,
            x1 - inset,
            chamberBottomY + 0.35,
            chamberTopY - 0.3,
            z0 + inset,
            z1 - inset,
            warmGlowColor,
          );

          // Dark timber floor & lintel framing bands around the glowing chamber
          archBodyBuilder.addSideWalls(
            x0 + 0.03,
            x1 - 0.03,
            chamberBottomY,
            chamberBottomY + 0.35,
            z0 + 0.03,
            z1 - 0.03,
            darkTimberColor,
          );
          archBodyBuilder.addSideWalls(
            x0 + 0.03,
            x1 - 0.03,
            chamberTopY - 0.3,
            chamberTopY,
            z0 + 0.03,
            z1 - 0.03,
            darkTimberColor,
          );
          archBodyBuilder.addBottomFace(
            x0 + 0.03,
            x1 - 0.03,
            chamberBottomY,
            z0 + 0.03,
            z1 - 0.03,
            darkTimberColor,
          );
        }

        // Ground-tier marble dais slice + open vermilion colonnade beneath the upper tier
        const daisTopY = baseHeight + 1.05 * moduleSize;
        archBodyBuilder.addSideWalls(
          x0,
          x1,
          baseHeight,
          daisTopY,
          z0,
          z1,
          marbleColor,
        );

        // Ground-tier lower roof collar slice (creates dramatic double-tiered silhouette!)
        const midBandY0 = baseHeight + 5.25 * moduleSize;
        const midBandY1 = baseHeight + 6.05 * moduleSize;
        archBodyBuilder.addSideWalls(
          x0,
          x1,
          midBandY0,
          midBandY1,
          z0,
          z1,
          darkTimberColor,
        );
        archBodyBuilder.addBottomFace(
          x0,
          x1,
          midBandY0,
          z0,
          z1,
          darkTimberColor,
        );

        // Vermilion column slice on outer edge of inner core
        if (d >= 2.2) {
          pillarSpecs.push({ x, z, y0: daisTopY, y1: midBandY0 });
        }

        // Track closest dark cell to exact center (0, 0) for the gilded bronze spire
        const centerDist = Math.hypot(x, z);
        if (!spireCell || centerDist < spireCell.dist) {
          spireCell = { x, z, topY: maxRoofY, dist: centerDist };
        }
        continue;
      }

      // 2. LOWER SWEEPING FLYING-EAVE OVERHANG & VERANDA (upperHalfSpan < d <= lowerHalfSpan)
      if (finderRole === "none" && d <= lowerHalfSpan) {
        const y00 = evalLowerRoofY(x0, z0, baseHeight);
        const y01 = evalLowerRoofY(x0, z1, baseHeight);
        const y11 = evalLowerRoofY(x1, z1, baseHeight);
        const y10 = evalLowerRoofY(x1, z0, baseHeight);
        const minRoofY = Math.min(y00, y01, y11, y10);
        const maxRoofY = Math.max(y00, y01, y11, y10);
        if (maxRoofY > maxHeight) maxHeight = maxRoofY;

        // Top face -> QR dark ink curved flying-eave roof cap!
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
          roofTone,
        );

        // Floating swept roof thickness (dramatic open air underneath the flying eaves!)
        const roofBottomY = minRoofY - 0.62 * moduleSize;
        addSlopedRoofSkirt(
          archBodyBuilder,
          x0,
          x1,
          z0,
          z1,
          roofBottomY,
          y00,
          y01,
          y11,
          y10,
          roofUnderColor,
        );

        // Grounded stepped marble dais slice + vermilion timber colonnade on veranda ring
        if (d <= daisHalfSpan) {
          const daisTopY =
            baseHeight + (d <= daisHalfSpan - 0.8 ? 0.95 : 0.52) * moduleSize;
          archBodyBuilder.addSideWalls(
            x0,
            x1,
            baseHeight,
            daisTopY,
            z0,
            z1,
            marbleColor,
          );

          // Vermilion balustrade rail accent on outer dais perimeter
          if (d >= daisHalfSpan - 1.15) {
            pillarSpecs.push({ x, z, y0: daisTopY, y1: roofBottomY });
            archBodyBuilder.addSideWalls(
              x0 + 0.14,
              x1 - 0.14,
              daisTopY,
              daisTopY + 0.82 * moduleSize,
              z0 + 0.14,
              z1 - 0.14,
              vermilionColor,
            );
          }
        }

        // Hang delicate red silk palace lanterns strictly beneath outer corner flying-eave cells
        const isCornerEave =
          Math.abs(x) >= lowerHalfSpan - 1.4 &&
          Math.abs(z) >= lowerHalfSpan - 1.4;
        if (isCornerEave && lanternSpecs.length < 6) {
          lanternSpecs.push({ x, z, hangY: roofBottomY });
        }
        continue;
      }

      // 3. COURTYARD QR FINDER WALLS & OUTER DARK INK PAVERS
      let height: number;
      let color: THREE.Color;
      if (finderRole === "ring") {
        height = 0.78 * moduleSize;
        color = inkWall;
      } else if (finderRole === "core") {
        height = 0.94 * moduleSize;
        color = inkRoofA;
      } else {
        const subtleStep = ((row * 7 + col * 13) % 3) * 0.055;
        height = (0.2 + subtleStep) * moduleSize;
        color = (row + col) % 2 === 0 ? inkPaverA : inkPaverB;
      }

      const topY = baseHeight + height;
      qrTopCapsBuilder.addTopFace(x0, x1, topY, z0, z1, color);
      archBodyBuilder.addSideWalls(x0, x1, baseHeight, topY, z0, z1, color);
    }
  }

  // Merge structural Pagoda sides & glowing shoji chambers
  const archBodyGeo = archBodyBuilder.build();
  archBodyGeo.name = "pagoda-distorted-body";
  const archBodyMesh = new THREE.Mesh(archBodyGeo, archBodyMat);
  archBodyMesh.name = "pagoda-distorted-body";
  archBodyMesh.castShadow = true;
  archBodyMesh.receiveShadow = true;
  root.add(archBodyMesh);

  if (glowChamberBuilder.count > 0) {
    const glowGeo = glowChamberBuilder.build();
    glowGeo.name = "pagoda-glowing-chambers";
    const glowMesh = new THREE.Mesh(glowGeo, glowMat);
    glowMesh.name = "pagoda-glowing-chambers";
    root.add(glowMesh);
  }

  // Instanced slender vermilion timber columns strictly centered inside QR '1' cells
  if (pillarSpecs.length > 0) {
    const colGeo = new THREE.CylinderGeometry(0.18, 0.21, 1, 10);
    const colInstanced = new THREE.InstancedMesh(
      colGeo,
      vermilionColMat,
      pillarSpecs.length,
    );
    colInstanced.name = "pagoda-vermilion-columns";
    colInstanced.castShadow = true;
    colInstanced.receiveShadow = true;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < pillarSpecs.length; i++) {
      const p = pillarSpecs[i];
      const h = Math.max(0.2, p.y1 - p.y0);
      dummy.position.set(p.x, p.y0 + h / 2, p.z);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      colInstanced.setMatrixAt(i, dummy.matrix);
    }
    colInstanced.instanceMatrix.needsUpdate = true;
    root.add(colInstanced);
  }

  // Delicate hanging red silk lanterns strictly tucked beneath dark corner eaves
  const lanternBulbGeo = new THREE.SphereGeometry(0.22, 10, 8);
  const lanternCapGeo = new THREE.CylinderGeometry(0.12, 0.14, 0.08, 8);
  for (const spec of lanternSpecs) {
    const lantern = new THREE.Group();
    lantern.position.set(spec.x, spec.hangY, spec.z);

    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6),
      archBodyMat,
    );
    cord.position.y = -0.27;

    const bulb = new THREE.Mesh(lanternBulbGeo, silkLanternMat);
    bulb.scale.set(0.95, 1.25, 0.95);
    bulb.position.y = -0.72;

    const topCap = new THREE.Mesh(lanternCapGeo, bronzeGoldMat);
    topCap.position.y = -0.4;
    const botCap = new THREE.Mesh(lanternCapGeo, bronzeGoldMat);
    botCap.position.y = -1.04;

    lantern.add(cord, bulb, topCap, botCap);
    root.add(lantern);
  }

  // Gilded bronze lotus spire crowning the center-most dark QR roof cell
  if (spireCell) {
    const spire = new THREE.Group();
    spire.position.set(spireCell.x, spireCell.topY, spireCell.z);

    const lotusBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.34, 0.36, 8),
      bronzeGoldMat,
    );
    lotusBase.position.y = 0.18;

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 8),
      bronzeGoldMat,
    );
    orb.position.y = 0.58;

    const needle = new THREE.Mesh(
      new THREE.ConeGeometry(0.1, 1.45, 8),
      bronzeGoldMat,
    );
    needle.position.y = 1.42;

    spire.add(lotusBase, orb, needle);
    root.add(spire);
    maxHeight = Math.max(maxHeight, spireCell.topY + 2.2);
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
