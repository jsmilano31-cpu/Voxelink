"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface TeaDockProps {
  matrixSpan: number;
}

const PETAL_COUNT = 42;
const STEAM_COUNT = 8;

/**
 * Serene Jianghu riverside details placed gracefully beside the stone terrace:
 * - Cantilevered dark-timber tea dock extending over the misty river with a
 *   clay teapot, celadon cup, and gently rising animated tea steam wisps.
 * - Slender ink-green bamboo culms gently swaying in the dawn breeze.
 * - Soft drifting plum blossom petals floating across the courtyard & water.
 */
export function TeaDockAndAtmosphere({ matrixSpan }: TeaDockProps) {
  const half = matrixSpan / 2;
  const bambooRef = useRef<THREE.Group | null>(null);
  const petalsRef = useRef<THREE.InstancedMesh | null>(null);
  const steamRef = useRef<THREE.InstancedMesh | null>(null);

  const materials = useMemo(() => {
    const woodMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#4B3A30"),
      roughness: 0.85,
      metalness: 0.04,
    });
    const bambooMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#446249"),
      roughness: 0.68,
      metalness: 0.04,
    });
    const bambooLeafMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#527456"),
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    const clayMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#6D3D2D"),
      roughness: 0.5,
    });
    const celadonMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#A1BFB2"),
      roughness: 0.25,
    });
    const petalMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#F4CFD7"),
      side: THREE.DoubleSide,
    });
    const steamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#FAF7F0"),
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    return {
      woodMat,
      bambooMat,
      bambooLeafMat,
      clayMat,
      celadonMat,
      petalMat,
      steamMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      for (const mat of Object.values(materials)) {
        mat.dispose();
      }
    };
  }, [materials]);

  // Deterministic drifting petal seeds (no Math.random during render)
  const petalSeeds = useMemo(() => {
    return Array.from({ length: PETAL_COUNT }, (_, i) => {
      const h = (n: number) => {
        const v = Math.sin((i + 1) * 91.7 + n * 47.3) * 43758.5453;
        return v - Math.floor(v);
      };
      return {
        x0: (h(1) - 0.5) * (matrixSpan * 1.65),
        y0: 1.5 + h(2) * 14,
        z0: (h(3) - 0.5) * (matrixSpan * 1.65),
        speedY: 0.35 + h(4) * 0.45,
        driftX: 0.45 + h(5) * 0.5,
        phase: h(6) * Math.PI * 2,
        scale: 0.14 + h(7) * 0.12,
      };
    });
  }, [matrixSpan]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Dock sits peacefully along the right-front riverside edge (+X, +Z)
  const dockX = half + 3.4;
  const dockZ = half * 0.42;
  const teapotWorldX = dockX + 0.35;
  const teapotWorldY = 1.55;
  const teapotWorldZ = dockZ;

  useFrame((state) => {
    const t = state.clock.elapsedTime;

    // Subtle breeze sway on the bamboo grove
    if (bambooRef.current) {
      bambooRef.current.rotation.z = Math.sin(t * 0.9) * 0.028;
      bambooRef.current.rotation.x = Math.cos(t * 0.65) * 0.018;
    }

    // Drifting plum blossom petals
    if (petalsRef.current) {
      for (let i = 0; i < PETAL_COUNT; i++) {
        const p = petalSeeds[i];
        const cycleY = ((p.y0 - t * p.speedY) % 15 + 15) % 15;
        const x = p.x0 + Math.sin(t * 0.7 + p.phase) * 1.6 + ((t * p.driftX) % 16) - 8;
        const z = p.z0 + Math.cos(t * 0.6 + p.phase) * 1.3;

        dummy.position.set(x, cycleY + 0.5, z);
        dummy.rotation.set(t * 0.9 + p.phase, t * 1.1, Math.sin(t + p.phase));
        dummy.scale.set(p.scale, p.scale * 0.55, p.scale);
        dummy.updateMatrix();
        petalsRef.current.setMatrixAt(i, dummy.matrix);
      }
      petalsRef.current.instanceMatrix.needsUpdate = true;
    }

    // Gentle rising tea steam wisps above the riverside dock teapot
    if (steamRef.current) {
      for (let i = 0; i < STEAM_COUNT; i++) {
        const phase = ((t * 0.34 + i / STEAM_COUNT) % 1 + 1) % 1;
        const rise = phase * 2.2;
        const swayX = Math.sin(t * 1.4 + i * 1.3) * 0.14 * phase;
        const swayZ = Math.cos(t * 1.1 + i * 0.9) * 0.14 * phase;
        const s = (0.14 + phase * 0.32) * Math.sin(phase * Math.PI);

        dummy.position.set(
          teapotWorldX + swayX,
          teapotWorldY + 0.25 + rise,
          teapotWorldZ + swayZ,
        );
        dummy.rotation.set(0, t * 0.5 + i, 0);
        dummy.scale.set(s, s * 0.55, s);
        dummy.updateMatrix();
        steamRef.current.setMatrixAt(i, dummy.matrix);
      }
      steamRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  // Slender bamboo culm specs framing the quiet left-back terrace corner (-X, -Z)
  const bambooStalks = useMemo(
    () => [
      { x: -half - 2.3, z: -half + 2.4, h: 12.5, r: 0.14, leanX: 0.07, leanZ: 0.04 },
      { x: -half - 3.1, z: -half + 3.5, h: 10.2, r: 0.12, leanX: 0.11, leanZ: -0.05 },
      { x: -half - 2.0, z: -half + 4.3, h: 8.6, r: 0.11, leanX: 0.05, leanZ: 0.08 },
      { x: -half - 3.6, z: -half + 1.8, h: 11.4, r: 0.13, leanX: -0.04, leanZ: 0.06 },
      { x: half + 2.4, z: -half + 2.8, h: 9.8, r: 0.12, leanX: -0.08, leanZ: 0.05 },
      { x: half + 3.2, z: -half + 4.1, h: 7.9, r: 0.1, leanX: -0.06, leanZ: -0.04 },
    ],
    [half],
  );

  return (
    <group>
      {/* Cantilevered dark-wood riverside tea dock */}
      <group position={[dockX, 0.2, dockZ]}>
        {/* Wooden dock deck */}
        <mesh position={[0, 0.18, 0]} material={materials.woodMat} castShadow receiveShadow>
          <boxGeometry args={[4.8, 0.24, 5.4]} />
        </mesh>
        {/* Bridge connector to stone terrace */}
        <mesh position={[-2.4, 0.26, 0]} material={materials.woodMat} receiveShadow>
          <boxGeometry args={[1.4, 0.2, 2.8]} />
        </mesh>
        {/* Timber pilings descending into the misty river */}
        {[
          [2.0, -2.2],
          [2.0, 2.2],
          [-1.6, -2.2],
          [-1.6, 2.2],
        ].map(([px, pz], idx) => (
          <mesh key={idx} position={[px, -1.05, pz]} material={materials.woodMat}>
            <cylinderGeometry args={[0.16, 0.18, 2.5, 8]} />
          </mesh>
        ))}

        {/* Minimalist riverside low tea table, cushion, teapot & teacup */}
        <group position={[0.35, 0.3, 0]}>
          <mesh position={[0, 0.62, 0]} material={materials.woodMat} castShadow>
            <boxGeometry args={[1.65, 0.12, 1.15]} />
          </mesh>
          {[
            [-0.65, -0.42],
            [0.65, -0.42],
            [-0.65, 0.42],
            [0.65, 0.42],
          ].map(([lx, lz], idx) => (
            <mesh key={idx} position={[lx, 0.31, lz]} material={materials.woodMat}>
              <boxGeometry args={[0.1, 0.62, 0.1]} />
            </mesh>
          ))}
          {/* Zisha clay teapot */}
          <mesh position={[0, 0.88, 0]} scale={[1.15, 0.82, 1.15]} material={materials.clayMat}>
            <sphereGeometry args={[0.26, 10, 8]} />
          </mesh>
          {/* Celadon teacup */}
          <mesh position={[0.45, 0.78, 0.22]} material={materials.celadonMat}>
            <cylinderGeometry args={[0.12, 0.08, 0.16, 10]} />
          </mesh>
          {/* Floor meditation / tea cushion */}
          <mesh position={[-1.15, 0.1, 0.1]} material={materials.celadonMat}>
            <cylinderGeometry args={[0.52, 0.56, 0.18, 12]} />
          </mesh>
        </group>
      </group>

      {/* Swaying riverside ink-green bamboo */}
      <group ref={bambooRef}>
        {bambooStalks.map((s, idx) => (
          <group
            key={idx}
            position={[s.x, -1.6, s.z]}
            rotation={[s.leanZ, 0, s.leanX]}
          >
            <mesh position={[0, s.h / 2, 0]} material={materials.bambooMat} castShadow>
              <cylinderGeometry args={[s.r * 0.72, s.r, s.h, 7]} />
            </mesh>
            {/* Delicate tufted bamboo leaf clusters near top */}
            {[0.68, 0.82, 0.94].map((ratio, lIdx) => (
              <mesh
                key={lIdx}
                position={[
                  (lIdx % 2 === 0 ? 1 : -1) * 0.55,
                  s.h * ratio,
                  (lIdx - 1) * 0.32,
                ]}
                rotation={[0.35, lIdx * 2.1, (lIdx % 2 === 0 ? -1 : 1) * 0.55]}
                material={materials.bambooLeafMat}
              >
                <coneGeometry args={[0.42, 1.45, 4]} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Animated drifting plum blossom petals */}
      <instancedMesh
        ref={petalsRef}
        args={[undefined, undefined, PETAL_COUNT]}
        material={materials.petalMat}
      >
        <circleGeometry args={[1, 5]} />
      </instancedMesh>

      {/* Rising tea steam wisps */}
      <instancedMesh
        ref={steamRef}
        args={[undefined, undefined, STEAM_COUNT]}
        material={materials.steamMat}
      >
        <sphereGeometry args={[1, 8, 6]} />
      </instancedMesh>
    </group>
  );
}
