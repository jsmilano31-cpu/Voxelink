"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  OrbitControls,
  OrthographicCamera,
  PerspectiveCamera,
} from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { computeQrOrthographicFrustum } from "@/engine/camera/cameraMath";
import type { ModelBounds } from "@/engine/geometry/geometryTypes";
import { getQrTheme } from "@/engine/themes/registry";
import { useEditorStore } from "@/store/editorStore";
import type { QrThemeId } from "@/types/editor";

interface CameraControllerProps {
  bounds: ModelBounds;
  themeId: QrThemeId;
  isLockedQrMode: boolean;
  isTransitioningToQr: boolean;
}

export function CameraController({
  bounds,
  themeId,
  isLockedQrMode,
  isTransitioningToQr,
}: CameraControllerProps) {
  const cameraResetToken = useEditorStore((s) => s.cameraResetToken);
  const { size } = useThree();

  const perspectiveRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orthoRef = useRef<THREE.OrthographicCamera | null>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const returningTo3dRef = useRef(false);
  const prevLockedRef = useRef(isLockedQrMode);

  const preset = useMemo(
    () => getQrTheme(themeId).getCameraPresets(bounds).perspective,
    [themeId, bounds],
  );

  const aspect = size.height > 0 ? size.width / size.height : 1;
  const orthoFrustum = useMemo(() => {
    const base = computeQrOrthographicFrustum(bounds, aspect, 1.42);
    // Nudge camera target slightly south (+Z) so the full QR + quiet zone sits
    // cleanly above the bottom floating capsule even on compact laptop screens.
    const zOffset = bounds.depth * 0.045;
    return {
      ...base,
      position: [base.position[0], base.position[1], zOffset] as [
        number,
        number,
        number,
      ],
      target: [0, 0, zOffset] as [number, number, number],
    };
  }, [bounds, aspect]);

  const goalPos = useMemo(() => new THREE.Vector3(), []);
  const goalTarget = useMemo(() => new THREE.Vector3(), []);

  // Synchronously lock exact calibrated orthographic QR camera with zero OrbitControls distortion.
  useLayoutEffect(() => {
    if (!isLockedQrMode) return;
    const ortho = orthoRef.current;
    if (!ortho) return;

    ortho.left = orthoFrustum.left;
    ortho.right = orthoFrustum.right;
    ortho.top = orthoFrustum.top;
    ortho.bottom = orthoFrustum.bottom;
    ortho.near = orthoFrustum.near;
    ortho.far = orthoFrustum.far;
    ortho.zoom = 1;
    ortho.position.set(...orthoFrustum.position);
    ortho.up.set(...orthoFrustum.up);
    ortho.lookAt(...orthoFrustum.target);
    ortho.updateProjectionMatrix();
    ortho.updateMatrixWorld(true);
  }, [isLockedQrMode, orthoFrustum, cameraResetToken]);

  // Trigger smooth glide back to heroic 3/4 riverside framing when returning from QR mode or resetting.
  useEffect(() => {
    if (prevLockedRef.current && !isLockedQrMode) {
      returningTo3dRef.current = true;
      const persp = perspectiveRef.current;
      if (persp) {
        const span = Math.max(bounds.width, bounds.depth);
        persp.position.set(0, span * 1.45, 0.8);
        persp.up.set(0, 1, 0);
        persp.lookAt(0, 0, 0);
      }
    }
    prevLockedRef.current = isLockedQrMode;
  }, [isLockedQrMode, bounds]);

  useEffect(() => {
    if (isLockedQrMode) return;
    const persp = perspectiveRef.current;
    const controls = controlsRef.current;
    if (!persp) return;

    if (cameraResetToken > 0) {
      persp.position.set(...preset.position);
      persp.up.set(0, 1, 0);
      persp.lookAt(...preset.target);
      persp.updateProjectionMatrix();
      if (controls) {
        controls.target.set(...preset.target);
        controls.update();
      }
    }
  }, [cameraResetToken, isLockedQrMode, preset]);

  useFrame((_, delta) => {
    if (isLockedQrMode) return;
    const persp = perspectiveRef.current;
    const controls = controlsRef.current;
    if (!persp || !controls) return;

    const alpha = 1 - Math.exp(-Math.min(delta, 0.05) * 6.5);

    if (isTransitioningToQr) {
      returningTo3dRef.current = false;
      const span = Math.max(bounds.width, bounds.depth);
      goalPos.set(0, span * 1.48, 0.65);
      goalTarget.set(0, 0, 0);
      persp.position.lerp(goalPos, alpha);
      controls.target.lerp(goalTarget, alpha);
      controls.update();
    } else if (returningTo3dRef.current) {
      goalPos.set(...preset.position);
      goalTarget.set(...preset.target);
      persp.position.lerp(goalPos, alpha);
      controls.target.lerp(goalTarget, alpha);
      controls.update();
      if (persp.position.distanceTo(goalPos) < 0.35) {
        returningTo3dRef.current = false;
      }
    }
  });

  if (isLockedQrMode) {
    return (
      <OrthographicCamera
        ref={orthoRef}
        makeDefault
        left={orthoFrustum.left}
        right={orthoFrustum.right}
        top={orthoFrustum.top}
        bottom={orthoFrustum.bottom}
        near={orthoFrustum.near}
        far={orthoFrustum.far}
        position={orthoFrustum.position}
        up={orthoFrustum.up}
      />
    );
  }

  const maxDistance = Math.max(bounds.width, bounds.depth) * 2.8;

  return (
    <>
      <PerspectiveCamera
        ref={perspectiveRef}
        makeDefault
        fov={32}
        near={0.2}
        far={500}
        position={preset.position}
      />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.07}
        enableRotate={!isTransitioningToQr}
        enablePan={!isTransitioningToQr}
        enableZoom={!isTransitioningToQr}
        minDistance={16}
        maxDistance={maxDistance}
        minPolarAngle={0.02}
        maxPolarAngle={Math.PI * 0.46}
        target={preset.target}
      />
    </>
  );
}
