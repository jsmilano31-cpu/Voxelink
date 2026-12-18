"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const MOUNTAIN_VERTEX_SHADER = /* glsl */ `
  attribute float aHeightNorm;
  varying float vHeightNorm;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vHeightNorm = aHeightNorm;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const MOUNTAIN_FRAGMENT_SHADER = /* glsl */ `
  varying float vHeightNorm;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  uniform float uTime;
  uniform vec3 uMistColor;
  uniform vec3 uShadowInk;
  uniform vec3 uLitInk;
  uniform vec3 uSunDir;
  uniform float uOpacity;
  uniform float uDetailStrength;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 19.19);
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

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise2D(p);
      p = p * 2.08 + vec2(13.7, 29.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uSunDir);

    // Directional dawn lighting across true 3D sculpted karst cliffs
    float ndl = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);

    // Traditional Chinese Shan-Shui "axe-cut" rock cliff brushstroke texture (斧劈皴)
    vec2 rockCoord = vec2(vWorldPos.x * 0.14 + vWorldPos.z * 0.14, vWorldPos.y * 0.09);
    float crag = fbm(rockCoord);
    float verticalStroke = fbm(vec2(rockCoord.x * 2.8, rockCoord.y * 0.65));
    float ridgeStipple = noise2D(rockCoord * 5.2);

    float rockTone = clamp(
      ndl * 0.62 + (crag - 0.5) * 0.45 * uDetailStrength + (verticalStroke - 0.5) * 0.35 * uDetailStrength,
      0.0,
      1.0
    );

    vec3 col = mix(uShadowInk, uLitInk, rockTone);

    // Subtle dark-ink pine treeline accent stippling along upper ridges
    float pineMask = smoothstep(0.62, 0.94, vHeightNorm) * smoothstep(0.42, 0.72, ridgeStipple);
    col = mix(col, uShadowInk * 0.72, pineMask * 0.34 * uDetailStrength);

    // Animated drifting valley cloud/mist veil curling across lower mountain slopes
    float driftMist = fbm(vec2(vWorldPos.x * 0.028 + uTime * 0.035, vWorldPos.y * 0.075 - uTime * 0.01));
    float valleyFog = 1.0 - smoothstep(0.04, 0.56 + driftMist * 0.24, vHeightNorm);
    col = mix(col, uMistColor, clamp(valleyFog, 0.0, 0.96));

    // Soft mist feathering right at the waterline
    float alpha = smoothstep(0.0, 0.16, vHeightNorm) * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`;

interface KarstRangeSpec {
  radius: number;
  thickness: number;
  baseY: number;
  maxHeight: number;
  seed: number;
  shadowInk: string;
  litInk: string;
  opacity: number;
  detailStrength: number;
  arcStart: number;
  arcEnd: number;
}

/**
 * Generates a true 3D sculpted karst mountain range mesh (with front slopes,
 * jagged displaced rocky ridges, back slopes, and real computed 3D normals)
 * so dawn light & ink-wash brushstroke shaders carve genuine cliff depth.
 */
function buildVolumetricKarstRange(spec: KarstRangeSpec): THREE.BufferGeometry {
  const lengthSegs = 128;
  const crossSegs = 8; // 0 = front mist toe -> 4 = jagged karst crest -> 8 = back slope
  const positions: number[] = [];
  const heightNorms: number[] = [];
  const indices: number[] = [];

  const profileHeight = (angle: number, t: number): number => {
    const w1 = Math.abs(Math.sin(angle * 3.0 + spec.seed));
    const w2 = Math.abs(Math.sin(angle * 6.5 + spec.seed * 1.8)) * 0.52;
    const w3 = Math.abs(Math.cos(angle * 13.0 - spec.seed * 0.9)) * 0.26;
    const w4 = Math.sin(angle * 25.0 + spec.seed * 2.7) * 0.09;

    const edgeFade = Math.pow(Math.sin(t * Math.PI), 0.72);
    // Steep Guilin / Huangshan karst spire profile
    const spire = Math.pow(Math.max(0, 1 - Math.abs(w1 - 0.52) * 1.2), 1.45);
    return Math.max(0.04, (spire * 0.72 + w2 + w3 + w4) * edgeFade);
  };

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    const angle = THREE.MathUtils.lerp(spec.arcStart, spec.arcEnd, t);
    const ridgePeakNorm = profileHeight(angle, t);
    const radialJitter = Math.sin(angle * 5.0 + spec.seed) * 10.0;
    const centerR = spec.radius + radialJitter;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    for (let j = 0; j <= crossSegs; j++) {
      const u = j / crossSegs; // 0..1 across mountain width
      const distFromCrest = Math.abs(u - 0.45) / 0.55; // steeper front cliff face!
      const crossSlope = Math.pow(Math.max(0, 1 - distFromCrest), 1.35);

      // Subtle craggy rock displacement along cliff slopes
      const rockCrag =
        (Math.sin(angle * 31.0 + j * 1.9 + spec.seed) * 0.055 +
          Math.cos(angle * 19.0 - j * 2.4) * 0.045) *
        crossSlope;

      const localHNorm = Math.max(0, Math.min(1, ridgePeakNorm * crossSlope + rockCrag));
      const y = spec.baseY + localHNorm * spec.maxHeight;

      const radialOffset = (u - 0.45) * spec.thickness * (1 + ridgePeakNorm * 0.4);
      const r = centerR + radialOffset;

      positions.push(cosA * r, y, sinA * r);
      heightNorms.push(localHNorm);
    }
  }

  const stride = crossSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < crossSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, c, b, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute(
    "aHeightNorm",
    new THREE.Float32BufferAttribute(heightNorms, 1),
  );
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const MOUNTAIN_RANGES: KarstRangeSpec[] = [
  // Nearest left/north rocky ink foothills
  {
    radius: 96,
    thickness: 26,
    baseY: -4.2,
    maxHeight: 30,
    seed: 1.5,
    shadowInk: "#2C3E44",
    litInk: "#667D7C",
    opacity: 0.96,
    detailStrength: 1.0,
    arcStart: -Math.PI * 1.15,
    arcEnd: -Math.PI * 0.12,
  },
  // Mid-distance dramatic Guilin karst spires
  {
    radius: 138,
    thickness: 34,
    baseY: -4.5,
    maxHeight: 52,
    seed: 4.3,
    shadowInk: "#4D6368",
    litInk: "#8DA39E",
    opacity: 0.9,
    detailStrength: 0.82,
    arcStart: -Math.PI * 1.35,
    arcEnd: Math.PI * 0.35,
  },
  // Secondary eastern riverside cliff spur
  {
    radius: 118,
    thickness: 24,
    baseY: -4.2,
    maxHeight: 34,
    seed: 11.2,
    shadowInk: "#3F545A",
    litInk: "#7B928E",
    opacity: 0.88,
    detailStrength: 0.9,
    arcStart: -Math.PI * 0.25,
    arcEnd: Math.PI * 0.55,
  },
  // Far pale-jade mist horizon peaks encircling the entire valley
  {
    radius: 192,
    thickness: 42,
    baseY: -4.5,
    maxHeight: 68,
    seed: 8.7,
    shadowInk: "#859B9A",
    litInk: "#B8C9C4",
    opacity: 0.78,
    detailStrength: 0.55,
    arcStart: -Math.PI,
    arcEnd: Math.PI,
  },
];

export function InkWashMountains() {
  const materialRefs = useRef<Array<THREE.ShaderMaterial | null>>([]);

  const ranges = useMemo(() => {
    const mistColor = new THREE.Color("#E8EFE8");
    const sunDir = new THREE.Vector3(-0.34, 0.26, -0.92).normalize();
    return MOUNTAIN_RANGES.map((spec) => ({
      geometry: buildVolumetricKarstRange(spec),
      uniforms: {
        uTime: { value: 0 },
        uMistColor: { value: mistColor },
        uShadowInk: { value: new THREE.Color(spec.shadowInk) },
        uLitInk: { value: new THREE.Color(spec.litInk) },
        uSunDir: { value: sunDir },
        uOpacity: { value: spec.opacity },
        uDetailStrength: { value: spec.detailStrength },
      },
    }));
  }, []);

  useEffect(() => {
    return () => {
      for (const r of ranges) {
        r.geometry.dispose();
      }
    };
  }, [ranges]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    for (const mat of materialRefs.current) {
      if (mat) {
        mat.uniforms.uTime.value += dt;
      }
    }
  });

  return (
    <group>
      {ranges.map((range, idx) => (
        <mesh key={idx} geometry={range.geometry} renderOrder={-6 + idx}>
          <shaderMaterial
            ref={(el) => {
              materialRefs.current[idx] = el;
            }}
            side={THREE.DoubleSide}
            transparent
            depthWrite={idx === 0}
            fog={false}
            uniforms={range.uniforms}
            vertexShader={MOUNTAIN_VERTEX_SHADER}
            fragmentShader={MOUNTAIN_FRAGMENT_SHADER}
          />
        </mesh>
      ))}
    </group>
  );
}
