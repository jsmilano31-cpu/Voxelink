import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import type { GeneratedModel } from "@/engine/geometry/geometryTypes";
import { setQrValidationRenderMode } from "@/engine/geometry/materials";

export interface GlbExportResult {
  filename: string;
  bytes: number;
}

/**
 * Serializes a GeneratedModel into a binary glTF 2.0 (.glb) ArrayBuffer.
 * Always exports standard PBR matte materials (preserving pure #000000/#FFFFFF
 * QR top faces and vertex-colored creature sides) without losing current scene state.
 *
 * Scale convention documented in model userData: 1 Three.js unit = 1 QR module.
 */
export async function exportModelToGlbArrayBuffer(
  model: GeneratedModel,
): Promise<ArrayBuffer> {
  const exporter = new GLTFExporter();
  const wasQrMode = model.qrQuietZoneMesh.visible;
  const prevScaleY = model.sculptureLayer.scale.y;

  const prevUserData = { ...model.group.userData };
  model.group.userData = {
    ...prevUserData,
    generator: "VOXELINK",
    themeId: model.themeId,
    scaleUnit: "1 unit = 1 QR module (recommended 1 cm per unit)",
    qrVersion: model.qrMatrix.version,
    qrSize: model.qrMatrix.size,
    quietZone: model.qrMatrix.quietZone,
  };

  model.sculptureLayer.scale.y = 1;
  setQrValidationRenderMode(model, false);

  try {
    const result = await new Promise<ArrayBuffer>((resolve, reject) => {
      exporter.parse(
        model.group,
        (output) => {
          if (output instanceof ArrayBuffer) {
            resolve(output);
          } else {
            reject(
              new Error("GLTFExporter did not return binary GLB output."),
            );
          }
        },
        (error) => {
          reject(
            error instanceof Error
              ? error
              : new Error("Failed to serialize 3D model to GLB."),
          );
        },
        {
          binary: true,
          onlyVisible: true,
        },
      );
    });

    if (result.byteLength <= 12) {
      throw new Error("Generated GLB file is empty.");
    }

    return result;
  } finally {
    model.group.userData = prevUserData;
    model.sculptureLayer.scale.y = prevScaleY;
    setQrValidationRenderMode(model, wasQrMode);
  }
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

/**
 * Exports the generated 3D voxel creature as a downloadable binary `.glb` file.
 */
export async function downloadModelGlb(
  model: GeneratedModel,
): Promise<GlbExportResult> {
  const buffer = await exportModelToGlbArrayBuffer(model);
  const blob = new Blob([buffer], { type: "model/gltf-binary" });
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const filename = `voxelink-${model.themeId}-${timestamp}.glb`;

  triggerBlobDownload(blob, filename);

  return {
    filename,
    bytes: buffer.byteLength,
  };
}
