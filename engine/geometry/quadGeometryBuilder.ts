import * as THREE from "three";

/**
 * Lightweight indexed BufferGeometry accumulator for merging static voxel quads
 * into a single draw-call mesh without intermediate BoxGeometry allocations.
 */
export class QuadGeometryBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly useVertexColors: boolean;
  private quadCount = 0;

  constructor(useVertexColors = false) {
    this.useVertexColors = useVertexColors;
  }

  public get count(): number {
    return this.quadCount;
  }

  /**
   * Appends a CCW quad defined by 4 vertices and an outward unit normal.
   */
  public addQuad(
    v0: [number, number, number],
    v1: [number, number, number],
    v2: [number, number, number],
    v3: [number, number, number],
    normal: [number, number, number],
    color?: THREE.Color,
  ): void {
    const baseIndex = this.positions.length / 3;

    this.positions.push(
      v0[0], v0[1], v0[2],
      v1[0], v1[1], v1[2],
      v2[0], v2[1], v2[2],
      v3[0], v3[1], v3[2],
    );

    for (let i = 0; i < 4; i++) {
      this.normals.push(normal[0], normal[1], normal[2]);
    }

    if (this.useVertexColors) {
      const r = color ? color.r : 1;
      const g = color ? color.g : 1;
      const b = color ? color.b : 1;
      for (let i = 0; i < 4; i++) {
        this.colors.push(r, g, b);
      }
    }

    this.indices.push(
      baseIndex,
      baseIndex + 1,
      baseIndex + 2,
      baseIndex,
      baseIndex + 2,
      baseIndex + 3,
    );

    this.quadCount += 1;
  }

  public addTopFace(
    x0: number,
    x1: number,
    y: number,
    z0: number,
    z1: number,
    color?: THREE.Color,
  ): void {
    this.addQuad(
      [x0, y, z0],
      [x0, y, z1],
      [x1, y, z1],
      [x1, y, z0],
      [0, 1, 0],
      color,
    );
  }

  public addBottomFace(
    x0: number,
    x1: number,
    y: number,
    z0: number,
    z1: number,
    color?: THREE.Color,
  ): void {
    this.addQuad(
      [x0, y, z0],
      [x1, y, z0],
      [x1, y, z1],
      [x0, y, z1],
      [0, -1, 0],
      color,
    );
  }

  public addSideWalls(
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    color?: THREE.Color,
  ): void {
    // Front (+Z)
    this.addQuad(
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
      [0, 0, 1],
      color,
    );
    // Back (-Z)
    this.addQuad(
      [x1, y0, z0],
      [x0, y0, z0],
      [x0, y1, z0],
      [x1, y1, z0],
      [0, 0, -1],
      color,
    );
    // Right (+X)
    this.addQuad(
      [x1, y0, z1],
      [x1, y0, z0],
      [x1, y1, z0],
      [x1, y1, z1],
      [1, 0, 0],
      color,
    );
    // Left (-X)
    this.addQuad(
      [x0, y0, z0],
      [x0, y0, z1],
      [x0, y1, z1],
      [x0, y1, z0],
      [-1, 0, 0],
      color,
    );
  }

  public build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute(
      "normal",
      new THREE.Float32BufferAttribute(this.normals, 3),
    );
    if (this.useVertexColors) {
      geometry.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(this.colors, 3),
      );
    }
    geometry.setIndex(this.indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}
