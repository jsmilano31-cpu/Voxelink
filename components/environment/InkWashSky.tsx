"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  uniform vec3 uHorizonColor;
  uniform vec3 uMidColor;
  uniform vec3 uZenithColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;

  void main() {
    float h = clamp(vWorldDir.y, -0.15, 1.0);
    float t1 = smoothstep(-0.05, 0.28, h);
    float t2 = smoothstep(0.22, 0.85, h);

    vec3 col = mix(uHorizonColor, uMidColor, t1);
    col = mix(col, uZenithColor, t2);

    // Subtle misty Song-dynasty dawn sun disk & atmospheric halo
    float sunDot = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 12.0) * 0.24;
    float disc = smoothstep(0.9965, 0.9988, sunDot) * 0.55;
    col += uSunColor * (halo + disc);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function InkWashSky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uHorizonColor: { value: new THREE.Color("#F1EBE0") },
          uMidColor: { value: new THREE.Color("#DBE4DF") },
          uZenithColor: { value: new THREE.Color("#B4C6C2") },
          uSunColor: { value: new THREE.Color("#FFF3D8") },
          uSunDir: { value: new THREE.Vector3(-0.34, 0.19, -0.92).normalize() },
        },
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  return (
    <mesh material={material} renderOrder={-10}>
      <sphereGeometry args={[280, 32, 24]} />
    </mesh>
  );
}
