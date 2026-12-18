"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const RIVER_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const RIVER_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform float uPierHalf;
  uniform vec3 uDeepColor;
  uniform vec3 uMidColor;
  uniform vec3 uSkyReflectColor;
  uniform vec3 uMistColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec3 uLanternColor;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  // 4-octave FBM for organic silky river texture & micro-wave detail
  float fbm(vec2 p) {
    float val = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      val += amp * noise2D(p);
      p = rot * p * 2.04 + vec2(17.1, 31.7);
      amp *= 0.5;
    }
    return val;
  }

  // Dual-layer flowing river heightfield
  float waterHeight(vec2 p, float t) {
    vec2 flow1 = p * 0.24 + vec2(t * 0.16, t * 0.09);
    vec2 flow2 = p * 0.52 + vec2(-t * 0.12, t * 0.19);
    vec2 micro = p * 1.38 + vec2(t * 0.28, -t * 0.22);

    float h = fbm(flow1) * 0.58 + fbm(flow2) * 0.30 + noise2D(micro) * 0.12;
    // Gentle long directional current swells
    h += sin(p.x * 0.18 + p.y * 0.08 + t * 0.7) * 0.08;
    return h;
  }

  // Signed distance to the square stone riverside pier
  float sdBox(vec2 p, vec2 b) {
    vec2 d = abs(p) - b;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  }

  void main() {
    vec2 p = vWorldPos.xz;
    float dist = length(p);

    // Analytical surface normal from dual-flow FBM heightfield
    float eps = 0.22;
    float hC = waterHeight(p, uTime);
    float hR = waterHeight(p + vec2(eps, 0.0), uTime);
    float hU = waterHeight(p + vec2(0.0, eps), uTime);
    vec3 N = normalize(vec3((hC - hR) * 1.45, 0.52, (hC - hU) * 1.45));

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    // Fresnel grazing-angle sky reflection
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

    // Painterly ink-jade water depth & silky current texture bands
    float streak = fbm(vec2(p.x * 0.12 + uTime * 0.08, p.y * 0.48 - uTime * 0.05));
    vec3 waterCol = mix(uDeepColor, uMidColor, smoothstep(0.28, 0.78, hC * 0.65 + streak * 0.45));

    // Blend subtle dawn sky reflection via Fresnel
    waterCol = mix(waterCol, uSkyReflectColor, clamp(fresnel * 0.68, 0.0, 0.72));

    // Soft diffuse sky modulation + crisp sparkling dawn specular glints on ripples
    vec3 H = normalize(L + V);
    float specBroad = pow(max(dot(N, H), 0.0), 18.0) * 0.22;
    float specSparkle = pow(max(dot(N, H), 0.0), 86.0) * 0.68;
    waterCol += uSunColor * (specBroad + specSparkle);

    // Subtle dark ink-wash mountain shadow reflection across the far northern water
    float farReflect = smoothstep(26.0, 88.0, -p.y) * (0.5 + 0.5 * fbm(vec2(p.x * 0.09, p.y * 0.22 + uTime * 0.12)));
    waterCol = mix(waterCol, uDeepColor * 0.78, farReflect * 0.26);

    // Square stone-pier shoreline ripples & delicate pale mist foam edge
    float pierDist = sdBox(p, vec2(uPierHalf + 0.55));
    float shoreMask = exp(-max(0.0, pierDist) * 0.42);
    float shoreRings = 0.5 + 0.5 * sin(pierDist * 2.4 - uTime * 1.8 + hC * 4.5);
    float foamLine = smoothstep(0.55, 0.0, max(0.0, pierDist)) * (0.45 + 0.55 * streak);
    waterCol = mix(waterCol, vec3(0.92, 0.94, 0.92), clamp(foamLine * 0.48 + shoreMask * shoreRings * 0.16, 0.0, 0.58));

    // Warm broken-ripple lantern reflection dancing beneath the distant cliffside pagoda (-46, -64)
    vec2 lanternVec = p - vec2(-42.0, -54.0);
    float lanternStreak = exp(-(lanternVec.x * lanternVec.x * 0.012 + lanternVec.y * lanternVec.y * 0.0028));
    float lanternRipple = smoothstep(0.32, 0.78, hC + sin(p.y * 1.5 - uTime * 2.2) * 0.18);
    waterCol += uLanternColor * lanternStreak * lanternRipple * 0.34;

    // Seamless mist horizon dissolution (zero harsh water edge)
    float mistFade = smoothstep(52.0, 185.0, dist);
    vec3 finalCol = mix(waterCol, uMistColor, mistFade);

    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

interface MistyRiverProps {
  matrixSpan: number;
}

export function MistyRiver({ matrixSpan }: MistyRiverProps) {
  const shaderRef = useRef<THREE.ShaderMaterial | null>(null);
  const pierHalf = matrixSpan / 2 + 0.65;

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPierHalf: { value: pierHalf },
      uDeepColor: { value: new THREE.Color("#4B6968") },
      uMidColor: { value: new THREE.Color("#7B9995") },
      uSkyReflectColor: { value: new THREE.Color("#DCE6E1") },
      uMistColor: { value: new THREE.Color("#E8EFE8") },
      uSunColor: { value: new THREE.Color("#FFF2D4") },
      uSunDir: { value: new THREE.Vector3(-0.34, 0.22, -0.92).normalize() },
      uLanternColor: { value: new THREE.Color("#F6BC6A") },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    if (shaderRef.current) {
      shaderRef.current.uniforms.uPierHalf.value = pierHalf;
    }
  }, [pierHalf]);

  useFrame((_, delta) => {
    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value += Math.min(delta, 0.05);
    }
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.65, 0]} receiveShadow>
      <circleGeometry args={[240, 96]} />
      <shaderMaterial
        ref={shaderRef}
        uniforms={uniforms}
        vertexShader={RIVER_VERTEX_SHADER}
        fragmentShader={RIVER_FRAGMENT_SHADER}
      />
    </mesh>
  );
}
