import * as THREE from "three";
import type { QrSceneModel } from "@/engine/geometry/geometryTypes";
import { setQrValidationRenderMode } from "@/engine/geometry/materials";
import type { QrRgbaImage } from "@/engine/qr/qrTypes";
import { getQrTheme } from "@/engine/themes/registry";
import { captureQrViewFromScene } from "@/engine/validation/captureQrView";
import { validateQrRgbaBuffer } from "@/engine/validation/validateQrBuffer";

export interface PngExportResult {
  filename: string;
  width: number;
  height: number;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function rgbaBufferToPngBlob(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not acquire 2D canvas context for PNG export.");
  }

  const imageData = ctx.createImageData(width, height);
  imageData.data.set(data);
  ctx.putImageData(imageData, 0, 0);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Browser failed to encode PNG image."));
    }, "image/png");
  });
}

/**
 * Exports a high-resolution (>= 1024px) calibrated Ink-on-Rice-Paper overhead
 * QR PNG with complete quiet zone, verified by jsQR before triggering download.
 */
export async function downloadQrViewPng(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  model: QrSceneModel,
): Promise<PngExportResult> {
  const totalModules = model.qrMatrix.size + model.qrMatrix.quietZone * 2;
  const pixelsPerModule = Math.max(24, Math.ceil(1024 / totalModules));

  const captured: QrRgbaImage = captureQrViewFromScene(gl, scene, model, {
    pixelsPerModule,
  });

  const verification = validateQrRgbaBuffer(captured, model.qrMatrix.payload);
  if (!verification.valid) {
    throw new Error(
      verification.error ??
        "High-resolution QR capture failed decode validation and was not exported.",
    );
  }

  const blob = await rgbaBufferToPngBlob(
    captured.data,
    captured.width,
    captured.height,
  );
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const filename = `voxelink-${model.themeId}-qr-${timestamp}.png`;

  triggerBlobDownload(blob, filename);

  return {
    filename,
    width: captured.width,
    height: captured.height,
  };
}

/**
 * Captures a clean 1280×960 atmospheric Wuxia riverside 3D snapshot directly
 * from the active theme's calibrated perspective camera without UI overlays.
 */
export async function downloadCreatureViewPng(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  model: QrSceneModel,
): Promise<PngExportResult> {
  const width = 1280;
  const height = 960;
  const theme = getQrTheme(model.themeId);
  const preset = theme.getCameraPresets(model.bounds).perspective;

  const perspCamera = new THREE.PerspectiveCamera(32, width / height, 0.1, 600);
  perspCamera.position.set(...preset.position);
  perspCamera.up.set(0, 1, 0);
  perspCamera.lookAt(...preset.target);
  perspCamera.updateProjectionMatrix();
  perspCamera.updateMatrixWorld(true);

  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    samples: 4,
    depthBuffer: true,
  });

  const prevRenderTarget = gl.getRenderTarget();
  const prevBackground = scene.background;
  const prevClearColor = new THREE.Color();
  gl.getClearColor(prevClearColor);
  const prevClearAlpha = gl.getClearAlpha();
  const wasQrMode = model.qrQuietZoneMesh.visible;
  const prevScaleY = model.sculptureLayer.scale.y;

  const hiddenEnv: Array<{ obj: THREE.Object3D; prevVisible: boolean }> = [];
  scene.traverse((obj) => {
    if (obj.userData?.excludeFromQrCapture) {
      hiddenEnv.push({ obj, prevVisible: obj.visible });
    }
  });

  const dawnMistBg = new THREE.Color("#E7EDE7");
  const rawPixels = new Uint8Array(width * height * 4);

  try {
    for (const entry of hiddenEnv) {
      entry.obj.visible = true;
    }
    model.sculptureLayer.scale.y = 1;
    setQrValidationRenderMode(model, false);
    scene.background = dawnMistBg;
    gl.setRenderTarget(renderTarget);
    gl.setClearColor(dawnMistBg, 1);
    gl.clear(true, true, true);
    gl.render(scene, perspCamera);
    gl.readRenderTargetPixels(renderTarget, 0, 0, width, height, rawPixels);
  } finally {
    gl.setRenderTarget(prevRenderTarget);
    gl.setClearColor(prevClearColor, prevClearAlpha);
    scene.background = prevBackground;
    model.sculptureLayer.scale.y = prevScaleY;
    setQrValidationRenderMode(model, wasQrMode);
    for (const entry of hiddenEnv) {
      entry.obj.visible = entry.prevVisible;
    }
    renderTarget.dispose();
  }

  const flipped = new Uint8ClampedArray(width * height * 4);
  const stride = width * 4;
  for (let y = 0; y < height; y++) {
    const srcOffset = (height - 1 - y) * stride;
    const dstOffset = y * stride;
    flipped.set(rawPixels.subarray(srcOffset, srcOffset + stride), dstOffset);
  }

  const blob = await rgbaBufferToPngBlob(flipped, width, height);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const filename = `voxelink-${model.themeId}-scene-${timestamp}.png`;

  triggerBlobDownload(blob, filename);

  return {
    filename,
    width,
    height,
  };
}
