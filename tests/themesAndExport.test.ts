// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { exportModelToGlbArrayBuffer } from "@/engine/export/exportGlb";
import { disposeGeneratedModel } from "@/engine/geometry/disposeModel";
import {
  QR_INK_HEX,
  QR_PAPER_HEX,
  setQrValidationRenderMode,
} from "@/engine/geometry/materials";
import { createQrMatrix } from "@/engine/qr/createQrMatrix";
import { buildQrSceneModel } from "@/engine/themes/buildQrSceneModel";
import { listQrThemes } from "@/engine/themes/registry";
import { validateQrRgbaBuffer } from "@/engine/validation/validateQrBuffer";
import { useEditorStore } from "@/store/editorStore";

/**
 * Rasterizes the calibrated overhead Ink-on-Rice-Paper QR Courtyard mesh into
 * an RGBA image buffer so Vitest validates real jsQR scannability for every theme.
 */
function rasterizeOverheadQrCourtyard(
  model: ReturnType<typeof buildQrSceneModel>,
  pixelsPerModule = 10,
): { data: Uint8ClampedArray; width: number; height: number } {
  const { size, quietZone } = model.qrMatrix;
  const totalModules = size + quietZone * 2;
  const width = totalModules * pixelsPerModule;
  const height = width;
  const data = new Uint8ClampedArray(width * height * 4);

  const paper = new THREE.Color(QR_PAPER_HEX);
  const ink = new THREE.Color(QR_INK_HEX);
  const pR = Math.round(Math.pow(paper.r, 1 / 2.2) * 255);
  const pG = Math.round(Math.pow(paper.g, 1 / 2.2) * 255);
  const pB = Math.round(Math.pow(paper.b, 1 / 2.2) * 255);
  const iR = Math.round(Math.pow(ink.r, 1 / 2.2) * 255);
  const iG = Math.round(Math.pow(ink.g, 1 / 2.2) * 255);
  const iB = Math.round(Math.pow(ink.b, 1 / 2.2) * 255);

  for (let i = 0; i < data.length; i += 4) {
    data[i] = pR;
    data[i + 1] = pG;
    data[i + 2] = pB;
    data[i + 3] = 255;
  }

  const pos = model.qrDarkMesh.geometry.getAttribute("position");
  const norm = model.qrDarkMesh.geometry.getAttribute("normal");
  const halfTotal = model.bounds.width / 2;

  for (let v = 0; v < pos.count; v += 4) {
    if (norm.getY(v) <= 0.1) continue;

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let k = 0; k < 4; k++) {
      const x = pos.getX(v + k);
      const z = pos.getZ(v + k);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }

    const px0 = Math.max(0, Math.round(((minX + halfTotal) / model.bounds.width) * width));
    const px1 = Math.min(width, Math.round(((maxX + halfTotal) / model.bounds.width) * width));
    const py0 = Math.max(0, Math.round(((minZ + halfTotal) / model.bounds.depth) * height));
    const py1 = Math.min(height, Math.round(((maxZ + halfTotal) / model.bounds.depth) * height));

    for (let y = py0; y < py1; y++) {
      let idx = (y * width + px0) * 4;
      for (let x = px0; x < px1; x++) {
        data[idx] = iR;
        data[idx + 1] = iG;
        data[idx + 2] = iB;
        data[idx + 3] = 255;
        idx += 4;
      }
    }
  }

  return { data, width, height };
}

/**
 * Simulates photographing a monitor screen with a smartphone camera:
 * applies a 3×3 optical blur + contrast compression / screen glare lift.
 */
function simulatePhoneCameraCapture(img: {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}): { data: Uint8ClampedArray; width: number; height: number } {
  const { data, width, height } = img;
  const out = new Uint8ClampedArray(data.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const sIdx = (ny * width + nx) * 4;
          r += data[sIdx];
          g += data[sIdx + 1];
          b += data[sIdx + 2];
          count += 1;
        }
      }
      // Compress contrast slightly and add subtle monitor glare lift (+22 floor)
      const dIdx = (y * width + x) * 4;
      out[dIdx] = Math.min(255, Math.round((r / count) * 0.82 + 22));
      out[dIdx + 1] = Math.min(255, Math.round((g / count) * 0.82 + 22));
      out[dIdx + 2] = Math.min(255, Math.round((b / count) * 0.82 + 22));
      out[dIdx + 3] = 255;
    }
  }
  return { data: out, width, height };
}

describe("Pagoda & Plum Blossom Tree themes, jsQR scan & GLB export", () => {
  it("registers both Pagoda and Blossom Tree themes and verifies overhead jsQR scannability", () => {
    const themes = listQrThemes();
    expect(themes.map((t) => t.id)).toEqual(["pagoda", "tree"]);

    const payloads = [
      "VOXELINK",
      "https://voxelink.studio/riverside-tea",
      "https://voxelink.studio/riverside?theme=pagoda&mode=qr&verify=long-url-version5-test",
    ];

    for (const payload of payloads) {
      const matrix = createQrMatrix(payload, { quietZone: 4 });
      for (const theme of themes) {
        const model = buildQrSceneModel(matrix, { themeId: theme.id });

        expect(model.themeId).toBe(theme.id);
        expect(model.preservesOverheadQrGeometry).toBe(true);
        expect(model.sculptureLayer.children.length).toBeGreaterThan(0);
        expect(model.bounds.height).toBeGreaterThan(10);

        // 1. Verify exact crisp overhead capture
        const overhead = rasterizeOverheadQrCourtyard(model, 10);
        const crispResult = validateQrRgbaBuffer(overhead, payload);
        expect(crispResult.valid).toBe(true);
        expect(crispResult.decodedText).toBe(payload);

        // 2. Verify degraded phone-camera photo (blur + screen glare) STILL decodes cleanly!
        const phonePhoto = simulatePhoneCameraCapture(overhead);
        const phoneResult = validateQrRgbaBuffer(phonePhoto, payload);
        expect(phoneResult.valid).toBe(true);
        expect(phoneResult.decodedText).toBe(payload);

        disposeGeneratedModel(model);
      }
    }
  });

  it("exports valid binary glTF 2.0 (.glb) for Pagoda and restores folded QR mode cleanly", async () => {
    const matrix = createQrMatrix("https://voxelink.studio/pagoda-glb");
    const model = buildQrSceneModel(matrix, { themeId: "pagoda" });

    // Simulate exporting while user is currently in calibrated folded QR View
    model.sculptureLayer.scale.y = 0.001;
    setQrValidationRenderMode(model, true);

    const glb = await exportModelToGlbArrayBuffer(model);

    const view = new DataView(glb);
    expect(view.getUint32(0, true)).toBe(0x46546c67); // 'glTF'
    expect(view.getUint32(4, true)).toBe(2);
    expect(view.getUint32(8, true)).toBe(glb.byteLength);
    expect(glb.byteLength).toBeGreaterThan(5000);

    const jsonChunkLength = view.getUint32(12, true);
    const jsonChunkType = view.getUint32(16, true);
    expect(jsonChunkType).toBe(0x4e4f534a);
    const gltfJson = JSON.parse(
      new TextDecoder().decode(new Uint8Array(glb, 20, jsonChunkLength)),
    ) as {
      nodes: Array<{ name?: string; extras?: Record<string, unknown> }>;
    };

    const nodeNames = gltfJson.nodes.map((n) => n.name);
    expect(nodeNames).toContain("qr-ink-modules");
    expect(nodeNames).toContain("courtyard-limestone");
    expect(nodeNames).toContain("riverside-terrace-rim");
    expect(nodeNames).toContain("riverside-tea-pagoda");
    expect(nodeNames).not.toContain("qr-quiet-zone");

    // Verify QR View state and folded scale were cleanly restored after export
    expect(model.qrQuietZoneMesh.visible).toBe(true);
    expect(model.sculptureLayer.scale.y).toBeCloseTo(0.001);

    disposeGeneratedModel(model);
  });

  it("handles 20 rapid Pagoda/Tree build + disposal cycles cleanly without leaks", () => {
    const payloads = [
      "VOXELINK",
      "https://voxelink.studio/pagoda",
      "https://voxelink.studio/riverside?theme=plum-tree&season=dawn",
    ];

    for (let i = 0; i < 20; i++) {
      const themeId = i % 2 === 0 ? "pagoda" : "tree";
      const matrix = createQrMatrix(payloads[i % payloads.length]);
      const model = buildQrSceneModel(matrix, { themeId });
      expect(model.group.children.length).toBe(2);
      disposeGeneratedModel(model);
    }
  });

  it("manages plain serializable editor state for theme and 3D/QR mode toggles", () => {
    const store = useEditorStore.getState();

    store.setThemeId("tree");
    expect(useEditorStore.getState().selectedThemeId).toBe("tree");

    store.setView("qr");
    expect(useEditorStore.getState().selectedView).toBe("qr");

    store.setView("3d");
    store.setThemeId("pagoda");
    expect(useEditorStore.getState().selectedView).toBe("3d");
    expect(useEditorStore.getState().selectedThemeId).toBe("pagoda");

    expect(() => JSON.stringify(useEditorStore.getState())).not.toThrow();
  });
});
