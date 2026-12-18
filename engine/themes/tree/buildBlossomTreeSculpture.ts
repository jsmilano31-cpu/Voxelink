import * as THREE from "three";
import { createCornerStoneLanterns } from "@/engine/themes/pagoda/buildPagodaSculpture";
import type { ThemeSculptureResult } from "@/engine/themes/themeTypes";
import type { QrMatrix } from "@/engine/qr/qrTypes";

/** Deterministic PRNG (Mulberry32) so the tree form is reproducible and clean. */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface BlossomPlacement {
  pos: THREE.Vector3;
  scale: [number, number, number];
  rot: [number, number, number];
  color: THREE.Color;
}

/**
 * Builds a tapered organic curved branch mesh along a Catmull-Rom spline
 * (far cleaner and more sculptural than blocky voxel sticks).
 */
function createTaperedBranchGeometry(
  points: THREE.Vector3[],
  startRadius: number,
  endRadius: number,
  tubularSegments = 12,
  radialSegments = 7,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const radius = THREE.MathUtils.lerp(startRadius, endRadius, Math.pow(t, 0.85));
    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);
      const vx = center.x + radius * (cos * N.x + sin * B.x);
      const vy = center.y + radius * (cos * N.y + sin * B.y);
      const vz = center.z + radius * (cos * N.z + sin * B.z);
      positions.push(vx, vy, vz);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an elegant Song-Dynasty Ancient Plum Blossom Tree (梅花古树) rooted
 * in the central QR courtyard: gnarled dark ink-bark trunk & curving boughs,
 * ~720 instanced faceted plum blossom clusters, quiet stone tea bench beneath
 * the canopy, and 3 delicate corner stone lanterns.
 */
export function buildBlossomTreeSculpture(params: {
  matrix: QrMatrix;
  moduleSize: number;
  baseHeight: number;
}): ThemeSculptureResult {
  const { matrix, moduleSize, baseHeight } = params;
  const root = new THREE.Group();
  root.name = "ancient-plum-blossom-tree";

  // Seed deterministically from payload length + matrix size so every tree is composed gracefully
  const rng = createRng(104729 + matrix.size * 31 + matrix.payload.length * 17);

  const barkMat = new THREE.MeshStandardMaterial({
    name: "plum_tree_bark",
    color: new THREE.Color("#332724"),
    roughness: 0.92,
    metalness: 0.03,
    flatShading: true,
  });

  const mossStoneMat = new THREE.MeshStandardMaterial({
    name: "garden_moss_rock",
    color: new THREE.Color("#526356"),
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });

  const blossomMat = new THREE.MeshStandardMaterial({
    name: "plum_blossoms",
    color: new THREE.Color("#FFFFFF"),
    roughness: 0.72,
    metalness: 0.0,
    flatShading: true,
  });

  const marbleMat = new THREE.MeshStandardMaterial({
    name: "garden_stone",
    color: new THREE.Color("#EDE7DC"),
    roughness: 0.86,
    metalness: 0.02,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    name: "garden_lantern_glow",
    color: new THREE.Color("#FCE5B8"),
    emissive: new THREE.Color("#F4B35B"),
    emissiveIntensity: 0.8,
    roughness: 0.65,
  });

  const slateMat = new THREE.MeshStandardMaterial({
    name: "garden_lantern_cap",
    color: new THREE.Color("#232E36"),
    roughness: 0.52,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });

  const clayTeapotMat = new THREE.MeshStandardMaterial({
    name: "garden_teapot",
    color: new THREE.Color("#6B3B2B"),
    roughness: 0.5,
  });

  const materials: THREE.Material[] = [
    barkMat,
    mossStoneMat,
    blossomMat,
    marbleMat,
    glowMat,
    slateMat,
    clayTeapotMat,
  ];

  const scale = Math.min(1.14, Math.max(0.9, matrix.size / 29)) * moduleSize;
  const treeGroup = new THREE.Group();
  treeGroup.position.set(0, baseHeight, 0);
  treeGroup.scale.setScalar(scale);

  // 1. Subtle natural garden rock mound framing the roots
  const mound = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.35, 1),
    mossStoneMat,
  );
  mound.scale.set(1.25, 0.36, 1.15);
  mound.position.set(-0.3, 0.35, -0.2);
  mound.receiveShadow = true;
  mound.castShadow = true;
  treeGroup.add(mound);

  // 2. Main gnarled bonsai-style leaning trunk (classic Song-dynasty S-curve)
  const trunkPoints = [
    new THREE.Vector3(-0.35, 0.25, -0.2),
    new THREE.Vector3(-1.35, 2.5, 0.15),
    new THREE.Vector3(-0.45, 5.1, 0.45),
    new THREE.Vector3(0.95, 7.6, -0.1),
    new THREE.Vector3(0.45, 10.1, -0.35),
  ];
  const trunkMesh = new THREE.Mesh(
    createTaperedBranchGeometry(trunkPoints, 1.12, 0.34, 16, 8),
    barkMat,
  );
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  treeGroup.add(trunkMesh);

  // Flared surface roots hugging the garden mound
  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2 + 0.35;
    const rootPts = [
      new THREE.Vector3(-0.35 + Math.cos(a) * 0.55, 0.95, -0.2 + Math.sin(a) * 0.55),
      new THREE.Vector3(-0.35 + Math.cos(a) * 1.45, 0.42, -0.2 + Math.sin(a) * 1.45),
      new THREE.Vector3(-0.35 + Math.cos(a) * 2.25, 0.08, -0.2 + Math.sin(a) * 2.25),
    ];
    const rootMesh = new THREE.Mesh(
      createTaperedBranchGeometry(rootPts, 0.38, 0.1, 6, 5),
      barkMat,
    );
    rootMesh.castShadow = true;
    treeGroup.add(rootMesh);
  }

  const blossomPalette = [
    new THREE.Color("#F6D6DD"), // Xuan soft blush
    new THREE.Color("#E8A5B5"), // plum rose
    new THREE.Color("#FCF4F5"), // dawn ivory petal
    new THREE.Color("#D47B90"), // deep plum blossom
    new THREE.Color("#F3C2CD"), // warm pink petal
  ];

  const blossoms: BlossomPlacement[] = [];
  let maxLocalY = 12;

  const addBlossomCluster = (
    anchor: THREE.Vector3,
    count: number,
    spreadRadius: number,
  ) => {
    for (let i = 0; i < count; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const rad = spreadRadius * (0.28 + Math.pow(rng(), 0.55) * 0.72);
      const pos = new THREE.Vector3(
        anchor.x + Math.sin(phi) * Math.cos(theta) * rad,
        anchor.y + Math.cos(phi) * rad * 0.62,
        anchor.z + Math.sin(phi) * Math.sin(theta) * rad,
      );
      if (pos.y + 0.9 > maxLocalY) maxLocalY = pos.y + 0.9;

      const s = 0.36 + rng() * 0.48;
      blossoms.push({
        pos,
        scale: [s * (0.9 + rng() * 0.3), s * (0.65 + rng() * 0.28), s * (0.9 + rng() * 0.3)],
        rot: [rng() * Math.PI, rng() * Math.PI, rng() * Math.PI],
        color: blossomPalette[Math.floor(rng() * blossomPalette.length)],
      });
    }
  };

  // 3. Curated primary sweeping boughs + secondary twigs
  const primaryBoughs: Array<{
    pts: THREE.Vector3[];
    r0: number;
    r1: number;
    clusterSize: number;
    clusterCount: number;
  }> = [
    // Sweeping dramatic low right-front bough (classic Wuxia plum silhouette)
    {
      pts: [
        new THREE.Vector3(-0.7, 4.7, 0.35),
        new THREE.Vector3(2.2, 5.6, 2.2),
        new THREE.Vector3(5.2, 6.1, 3.3),
        new THREE.Vector3(7.1, 6.7, 3.8),
      ],
      r0: 0.46,
      r1: 0.1,
      clusterSize: 2.3,
      clusterCount: 85,
    },
    // Sweeping left-front bough
    {
      pts: [
        new THREE.Vector3(-0.9, 4.3, 0.25),
        new THREE.Vector3(-3.6, 5.7, 1.9),
        new THREE.Vector3(-6.2, 7.1, 2.3),
      ],
      r0: 0.44,
      r1: 0.1,
      clusterSize: 2.25,
      clusterCount: 82,
    },
    // Graceful left-back upper bough
    {
      pts: [
        new THREE.Vector3(0.2, 6.9, 0.1),
        new THREE.Vector3(-2.6, 8.6, -2.1),
        new THREE.Vector3(-5.1, 9.6, -3.5),
      ],
      r0: 0.38,
      r1: 0.09,
      clusterSize: 2.15,
      clusterCount: 78,
    },
    // Graceful right-back upper bough
    {
      pts: [
        new THREE.Vector3(0.85, 7.5, -0.15),
        new THREE.Vector3(3.4, 8.9, -2.0),
        new THREE.Vector3(5.7, 9.8, -3.1),
      ],
      r0: 0.36,
      r1: 0.09,
      clusterSize: 2.1,
      clusterCount: 78,
    },
    // Sweeping front-center middle bough
    {
      pts: [
        new THREE.Vector3(0.55, 7.1, 0.1),
        new THREE.Vector3(0.4, 8.8, 2.9),
        new THREE.Vector3(-0.5, 9.9, 4.8),
      ],
      r0: 0.34,
      r1: 0.08,
      clusterSize: 2.1,
      clusterCount: 74,
    },
    // High crown boughs
    {
      pts: [
        new THREE.Vector3(0.5, 9.8, -0.3),
        new THREE.Vector3(-1.4, 11.4, 0.7),
        new THREE.Vector3(-2.9, 12.1, 1.2),
      ],
      r0: 0.28,
      r1: 0.08,
      clusterSize: 2.1,
      clusterCount: 74,
    },
    {
      pts: [
        new THREE.Vector3(0.5, 9.9, -0.35),
        new THREE.Vector3(2.2, 11.5, -0.5),
        new THREE.Vector3(3.6, 12.0, 0.3),
      ],
      r0: 0.28,
      r1: 0.08,
      clusterSize: 2.1,
      clusterCount: 74,
    },
  ];

  for (const bough of primaryBoughs) {
    const mesh = new THREE.Mesh(
      createTaperedBranchGeometry(bough.pts, bough.r0, bough.r1, 10, 6),
      barkMat,
    );
    mesh.castShadow = true;
    treeGroup.add(mesh);

    const tip = bough.pts[bough.pts.length - 1];
    const mid = bough.pts[Math.max(1, bough.pts.length - 2)];
    addBlossomCluster(tip, bough.clusterCount, bough.clusterSize);
    addBlossomCluster(
      mid.clone().add(new THREE.Vector3(0, 0.75, 0)),
      Math.round(bough.clusterCount * 0.48),
      bough.clusterSize * 0.78,
    );

    // Add 2 delicate secondary twigs branching off each main bough
    for (let s = 0; s < 2; s++) {
      const sideSign = s === 0 ? 1 : -1;
      const twigTip = mid.clone().add(
        new THREE.Vector3(
          sideSign * (1.2 + rng() * 1.1),
          1.1 + rng() * 1.1,
          (rng() - 0.5) * 2.0,
        ),
      );
      const twigMesh = new THREE.Mesh(
        createTaperedBranchGeometry(
          [
            mid.clone(),
            mid.clone().lerp(twigTip, 0.5).add(new THREE.Vector3(0, 0.35, 0)),
            twigTip,
          ],
          bough.r0 * 0.48,
          0.06,
          6,
          5,
        ),
        barkMat,
      );
      twigMesh.castShadow = true;
      treeGroup.add(twigMesh);
      addBlossomCluster(twigTip, 34, 1.55);
    }
  }

  // Crown apex blossoms
  addBlossomCluster(new THREE.Vector3(0.4, 11.4, -0.1), 72, 2.2);

  // 4. Single InstancedMesh for all ~800+ plum blossoms (1 GPU draw call!)
  const puffGeo = new THREE.IcosahedronGeometry(0.92, 1);
  const blossomInstanced = new THREE.InstancedMesh(
    puffGeo,
    blossomMat,
    blossoms.length,
  );
  blossomInstanced.name = "plum-blossom-canopy";
  blossomInstanced.castShadow = true;
  blossomInstanced.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < blossoms.length; i++) {
    const b = blossoms[i];
    dummy.position.copy(b.pos);
    dummy.rotation.set(b.rot[0], b.rot[1], b.rot[2]);
    dummy.scale.set(b.scale[0], b.scale[1], b.scale[2]);
    dummy.updateMatrix();
    blossomInstanced.setMatrixAt(i, dummy.matrix);
    blossomInstanced.setColorAt(i, b.color);
  }
  blossomInstanced.instanceMatrix.needsUpdate = true;
  if (blossomInstanced.instanceColor) {
    blossomInstanced.instanceColor.needsUpdate = true;
  }
  treeGroup.add(blossomInstanced);

  // 5. Peaceful carved stone garden tea table & teapot beneath the leaning boughs
  const teaBench = new THREE.Group();
  teaBench.position.set(2.85, 0, 2.25);

  const stoneTableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.08, 0.22, 10),
    marbleMat,
  );
  stoneTableTop.position.y = 0.88;
  stoneTableTop.castShadow = true;

  const stoneTableBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.65, 0.78, 8),
    marbleMat,
  );
  stoneTableBase.position.y = 0.39;

  const teapot = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 8),
    clayTeapotMat,
  );
  teapot.scale.set(1.15, 0.8, 1.15);
  teapot.position.set(0, 1.16, 0);

  const stool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.4, 0.54, 8),
    marbleMat,
  );
  stool.position.set(1.55, 0.27, 0.45);
  stool.castShadow = true;

  teaBench.add(stoneTableTop, stoneTableBase, teapot, stool);
  treeGroup.add(teaBench);

  root.add(treeGroup);

  // 6. Three subtle corner stone lanterns on the QR finder pedestals
  root.add(
    createCornerStoneLanterns(
      matrix,
      moduleSize,
      baseHeight,
      marbleMat,
      glowMat,
      slateMat,
    ),
  );

  return {
    group: root,
    materials,
    maxHeight: baseHeight + maxLocalY * scale,
  };
}
