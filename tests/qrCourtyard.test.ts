import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { computeQrOrthographicFrustum } from "@/engine/camera/cameraMath";
import { disposeGeneratedModel } from "@/engine/geometry/disposeModel";
import {
  QR_INK_HEX,
  QR_PAPER_HEX,
  setQrValidationRenderMode,
} from "@/engine/geometry/materials";
import { createQrMatrix } from "@/engine/qr/createQrMatrix";
import { buildQrSceneModel } from "@/engine/themes/buildQrSceneModel";
import {
  getModuleWorldPosition,
  getTotalBoardSpan,
} from "@/engine/themes/shared/buildQrCourtyard";

function relativeLuminance(hex: string): number {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

describe("Precision Ink-on-Rice-Paper QR Courtyard", () => {
  it("maps matrix indices symmetrically around world origin with top-left at (-X, -Z)", () => {
    const size = 29;
    expect(getModuleWorldPosition(14, 14, size, 1)).toEqual({ x: 0, z: 0 });
    expect(getModuleWorldPosition(0, 0, size, 1)).toEqual({ x: -14, z: -14 });
    expect(getModuleWorldPosition(28, 28, size, 1)).toEqual({ x: 14, z: 14 });
  });

  it("enforces >17:1 WCAG contrast ratio between Chinese Ink (#11161A) and Xuan Rice Paper (#FAF8F2)", () => {
    const lInk = relativeLuminance(QR_INK_HEX);
    const lPaper = relativeLuminance(QR_PAPER_HEX);
    const contrastRatio = (lPaper + 0.05) / (lInk + 0.05);

    expect(contrastRatio).toBeGreaterThan(17);
  });

  it("emits exact dark QR top quads matching matrix dark count and full courtyard floor", () => {
    const matrix = createQrMatrix("https://voxelink.studio/pagoda", {
      quietZone: 4,
    });
    const model = buildQrSceneModel(matrix, { themeId: "pagoda" });

    let darkCount = 0;
    for (const row of matrix.modules) {
      for (const cell of row) {
        if (cell === 1) darkCount += 1;
      }
    }

    const expectedSpan = getTotalBoardSpan(matrix.size, matrix.quietZone, 1);
    expect(model.bounds.width).toBe(expectedSpan);
    expect(model.bounds.depth).toBe(expectedSpan);
    expect(model.bounds.matrixSpan).toBe(matrix.size);

    // Every matrix cell has 1 courtyard floor quad.
    const floorQuads = (model.courtyardBaseMesh.geometry.index?.count ?? 0) / 6;
    expect(floorQuads).toBe(matrix.size * matrix.size);

    // Every dark module emits exactly 1 upward-facing sloped/flat top cap (4 vertices with normal.y > 0.1).
    const darkNormals = model.qrDarkMesh.geometry.getAttribute("normal");
    const darkPositions = model.qrDarkMesh.geometry.getAttribute("position");
    let topVerts = 0;
    let elevatedRoofVerts = 0;
    for (let i = 0; i < darkNormals.count; i++) {
      if (darkNormals.getY(i) > 0.1) {
        topVerts += 1;
        if (darkPositions.getY(i) > model.bounds.baseHeight + 5) {
          elevatedRoofVerts += 1;
        }
      }
    }
    expect(topVerts / 4).toBe(darkCount);
    // Distorted Pagoda elevates dark QR roof caps cleanly into the 3D Pagoda canopy!
    expect(model.preservesOverheadQrGeometry).toBe(true);
    expect(elevatedRoofVerts).toBeGreaterThan(80);

    disposeGeneratedModel(model);

    // Verify the QR-sliced Plum Blossom Tree also matches darkCount 1-to-1 with elevated canopy domes
    const treeModel = buildQrSceneModel(matrix, { themeId: "tree" });
    const treeNormals = treeModel.qrDarkMesh.geometry.getAttribute("normal");
    const treePositions = treeModel.qrDarkMesh.geometry.getAttribute("position");
    let treeTopVerts = 0;
    let treeElevatedVerts = 0;
    for (let i = 0; i < treeNormals.count; i++) {
      if (treeNormals.getY(i) > 0.1) {
        treeTopVerts += 1;
        if (treePositions.getY(i) > treeModel.bounds.baseHeight + 4.5) {
          treeElevatedVerts += 1;
        }
      }
    }
    expect(treeTopVerts / 4).toBe(darkCount);
    expect(treeModel.preservesOverheadQrGeometry).toBe(true);
    expect(treeElevatedVerts).toBeGreaterThan(80);

    disposeGeneratedModel(treeModel);
  });

  it("toggles cleanly between full 3D riverside mode and calibrated Ink-on-Rice-Paper QR mode", () => {
    const matrix = createQrMatrix("VOXELINK");
    const model = buildQrSceneModel(matrix, { themeId: "pagoda" });

    expect(model.sculptureLayer.visible).toBe(true);
    expect(model.terraceRimMesh.visible).toBe(true);
    expect(model.qrQuietZoneMesh.visible).toBe(false);
    expect(model.qrDarkMesh.material).toBe(model.materials.litInk);

    setQrValidationRenderMode(model, true);
    expect(model.sculptureLayer.visible).toBe(false);
    expect(model.terraceRimMesh.visible).toBe(false);
    expect(model.qrQuietZoneMesh.visible).toBe(true);
    expect(model.qrDarkMesh.material).toBe(model.materials.unlitInk);
    expect(model.courtyardBaseMesh.material).toBe(model.materials.unlitPaper);

    setQrValidationRenderMode(model, false);
    expect(model.sculptureLayer.visible).toBe(true);
    expect(model.terraceRimMesh.visible).toBe(true);
    expect(model.qrQuietZoneMesh.visible).toBe(false);

    disposeGeneratedModel(model);
  });

  it("computes upright orthographic QR frustum framing full board + quiet zone", () => {
    const matrix = createQrMatrix("https://voxelink.studio/pagoda", {
      quietZone: 4,
    });
    const model = buildQrSceneModel(matrix, { themeId: "tree" });
    const frustum = computeQrOrthographicFrustum(model.bounds, 16 / 9, 1.0);

    expect(frustum.up).toEqual([0, 0, -1]);
    expect(frustum.position[0]).toBe(0);
    expect(frustum.position[2]).toBe(0);
    expect(frustum.position[1]).toBeGreaterThan(model.bounds.height);
    expect(frustum.top - frustum.bottom).toBeCloseTo(model.bounds.depth);
    expect(frustum.right - frustum.left).toBeGreaterThanOrEqual(
      model.bounds.width,
    );

    disposeGeneratedModel(model);
  });
});
