"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";

/**
 * A delicate atmospheric 3-tier cliffside pagoda perched across the misty river
 * in the distance, with tiny warm lantern windows reflecting softly on the water.
 */
export function DistantRiversidePagoda() {
  const materials = useMemo(() => {
    const cliffMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#5D7073"),
      roughness: 0.95,
      flatShading: true,
    });
    const silhouetteMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#435459"),
      roughness: 0.85,
      flatShading: true,
    });
    const lanternMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#F7C87C"),
      toneMapped: false,
    });
    return { cliffMat, silhouetteMat, lanternMat };
  }, []);

  useEffect(() => {
    return () => {
      materials.cliffMat.dispose();
      materials.silhouetteMat.dispose();
      materials.lanternMat.dispose();
    };
  }, [materials]);

  return (
    <group position={[-46, -1.8, -64]} rotation={[0, 0.45, 0]} scale={1.15}>
      {/* Misty rocky river promontory */}
      <mesh
        position={[0, 2.2, 0]}
        scale={[1.45, 0.95, 1.15]}
        material={materials.cliffMat}
      >
        <dodecahedronGeometry args={[6.2, 1]} />
      </mesh>
      <mesh
        position={[6.5, 0.6, 2.4]}
        scale={[1.2, 0.55, 0.9]}
        material={materials.cliffMat}
      >
        <dodecahedronGeometry args={[3.8, 1]} />
      </mesh>

      {/* Distant 3-tier pagoda silhouette */}
      <group position={[0, 7.2, 0]}>
        {/* Tier 1 */}
        <mesh position={[0, 1.2, 0]} material={materials.silhouetteMat}>
          <cylinderGeometry args={[2.1, 2.3, 2.4, 8]} />
        </mesh>
        <mesh position={[0, 1.35, 1.9]} material={materials.lanternMat}>
          <boxGeometry args={[0.75, 0.95, 0.35]} />
        </mesh>
        <mesh position={[0, 2.8, 0]} material={materials.silhouetteMat}>
          <coneGeometry args={[3.9, 1.35, 8]} />
        </mesh>

        {/* Tier 2 */}
        <mesh position={[0, 4.1, 0]} material={materials.silhouetteMat}>
          <cylinderGeometry args={[1.6, 1.75, 1.9, 8]} />
        </mesh>
        <mesh position={[0, 4.15, 1.45]} material={materials.lanternMat}>
          <boxGeometry args={[0.55, 0.72, 0.3]} />
        </mesh>
        <mesh position={[0, 5.45, 0]} material={materials.silhouetteMat}>
          <coneGeometry args={[3.15, 1.25, 8]} />
        </mesh>

        {/* Tier 3 + Spire */}
        <mesh position={[0, 6.5, 0]} material={materials.silhouetteMat}>
          <cylinderGeometry args={[1.1, 1.25, 1.45, 8]} />
        </mesh>
        <mesh position={[0, 7.65, 0]} material={materials.silhouetteMat}>
          <coneGeometry args={[2.45, 1.35, 8]} />
        </mesh>
        <mesh position={[0, 8.9, 0]} material={materials.silhouetteMat}>
          <coneGeometry args={[0.16, 1.6, 6]} />
        </mesh>
      </group>
    </group>
  );
}
