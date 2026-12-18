import type * as THREE from "three";
import type { GeneratedModel } from "@/engine/geometry/geometryTypes";

export interface LiveSceneHandle {
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  model: GeneratedModel;
  revalidate: () => void;
}

/**
 * Lightweight runtime controller keeping live Three.js objects strictly out of
 * Zustand serializable state while allowing Export & Re-validate UI actions to
 * access the active renderer, scene, and model safely.
 */
class SceneController {
  private handle: LiveSceneHandle | null = null;

  public register(handle: LiveSceneHandle | null): void {
    this.handle = handle;
  }

  public getHandle(): LiveSceneHandle | null {
    return this.handle;
  }
}

export const sceneController = new SceneController();
