import * as THREE from "three";
import { computeQrOrthographicFrustum } from "@/engine/camera/cameraMath";
import type { GeneratedModel } from "@/engine/geometry/geometryTypes";
import { setQrValidationRenderMode } from "@/engine/geometry/materials";
import type { QrRgbaImage } from "@/engine/qr/qrTypes";

export interface CaptureQrViewOptions {
  /** Integer pixels per QR module for aliasing-free orthographic capture. */
  pixelsPerModule?: number;
}

/**
 * Renders the live 3D voxel model from the calibrated orthographic overhead QR
 * camera into an offscreen WebGLRenderTarget with pure unlit #000000/#FFFFFF
 * top-face contrast, then reads and Y-flips the RGBA pixel buffer for jsQR.
 */
export function captureQrViewFromScene(
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  model: GeneratedModel,
  options?: CaptureQrViewOptions,
): QrRgbaImage {
  const pixelsPerModule = options?.pixelsPerModule ?? 16;
  const totalModules = model.qrMatrix.size + model.qrMatrix.quietZone * 2;
  const resolution = totalModules * pixelsPerModule;

  const frustum = computeQrOrthographicFrustum(model.bounds, 1, 1.0);
  const orthoCamera = new THREE.OrthographicCamera(
    frustum.left,
    frustum.right,
    frustum.top,
    frustum.bottom,
    frustum.near,
    frustum.far,
  );
  orthoCamera.position.set(...frustum.position);
  orthoCamera.up.set(...frustum.up);
  orthoCamera.lookAt(...frustum.target);
  orthoCamera.updateProjectionMatrix();
  orthoCamera.updateMatrixWorld(true);

  const renderTarget = new THREE.WebGLRenderTarget(resolution, resolution, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: true,
    stencilBuffer: false,
  });

  // Snapshot current renderer, scene, helper visibility, and model material states.
  const prevRenderTarget = gl.getRenderTarget();
  const prevToneMapping = gl.toneMapping;
  const prevShadowEnabled = gl.shadowMap.enabled;
  const prevBackground = scene.background;
  const prevFog = scene.fog;
  const prevClearColor = new THREE.Color();
  gl.getClearColor(prevClearColor);
  const prevClearAlpha = gl.getClearAlpha();
  const wasQrMode = model.qrQuietZoneMesh.visible;

  const hiddenHelpers: Array<{ object: THREE.Object3D; prevVisible: boolean }> =
    [];
  scene.traverse((obj) => {
    if (obj.userData?.excludeFromQrCapture) {
      hiddenHelpers.push({ object: obj, prevVisible: obj.visible });
    }
  });

  const quietBg = model.materials.qrQuietZone.color.clone();
  const rawPixels = new Uint8Array(resolution * resolution * 4);

  try {
    for (const entry of hiddenHelpers) {
      entry.object.visible = false;
    }

    setQrValidationRenderMode(model, true);
    scene.fog = null;
    scene.background = quietBg;
    gl.toneMapping = THREE.NoToneMapping;
    gl.shadowMap.enabled = false;
    gl.setRenderTarget(renderTarget);
    gl.setClearColor(quietBg, 1);
    gl.clear(true, true, true);

    gl.render(scene, orthoCamera);
    gl.readRenderTargetPixels(
      renderTarget,
      0,
      0,
      resolution,
      resolution,
      rawPixels,
    );
  } finally {
    gl.setRenderTarget(prevRenderTarget);
    gl.setClearColor(prevClearColor, prevClearAlpha);
    gl.toneMapping = prevToneMapping;
    gl.shadowMap.enabled = prevShadowEnabled;
    scene.background = prevBackground;
    scene.fog = prevFog;
    setQrValidationRenderMode(model, wasQrMode);

    for (const entry of hiddenHelpers) {
      entry.object.visible = entry.prevVisible;
    }

    renderTarget.dispose();
  }

  // Flip Y axis: WebGL reads bottom-to-top, while ImageData / jsQR expect top-to-bottom.
  const flipped = new Uint8ClampedArray(resolution * resolution * 4);
  const rowStride = resolution * 4;
  for (let y = 0; y < resolution; y++) {
    const srcOffset = (resolution - 1 - y) * rowStride;
    const dstOffset = y * rowStride;
    flipped.set(rawPixels.subarray(srcOffset, srcOffset + rowStride), dstOffset);
  }

  return {
    width: resolution,
    height: resolution,
    pixelsPerModule,
    totalModules,
    data: flipped,
  };
}
