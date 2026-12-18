import * as THREE from "three";
import type { QrSceneModel } from "./geometryTypes";

/**
 * Recursively disposes every BufferGeometry and Material owned by a QrSceneModel
 * (including InstancedMesh geometries, inactive QR/lit materials, and theme materials).
 */
export function disposeGeneratedModel(model: QrSceneModel | null): void {
  if (!model) return;

  const disposedGeometries = new Set<THREE.BufferGeometry>();
  const disposedMaterials = new Set<THREE.Material>();

  model.group.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      if (object.geometry && !disposedGeometries.has(object.geometry)) {
        object.geometry.dispose();
        disposedGeometries.add(object.geometry);
      }

      const matList = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const mat of matList) {
        if (mat && !disposedMaterials.has(mat)) {
          mat.dispose();
          disposedMaterials.add(mat);
        }
      }
    }
  });

  for (const mat of Object.values(model.materials)) {
    if (mat && !disposedMaterials.has(mat)) {
      mat.dispose();
      disposedMaterials.add(mat);
    }
  }

  for (const mat of model.sculptureMaterials) {
    if (mat && !disposedMaterials.has(mat)) {
      mat.dispose();
      disposedMaterials.add(mat);
    }
  }
}
