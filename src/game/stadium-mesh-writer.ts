import * as THREE from "three";
import type { BowlColumn } from "./stadium-bowl-layout";

export type Rgb = readonly [number, number, number];
type Point = readonly [number, number, number];

/** Linear pigment of a CSS colour, ready for a vertex colour attribute. */
export function pigment(color: string, light = 1): Rgb {
  const value = new THREE.Color(color);
  return [value.r * light, value.g * light, value.b * light];
}

/** A point of a swept section: outward offset, height, brightness. The visible
 * side is the left one when walking the section away from the pitch. */
export type ProfilePoint = readonly [offset: number, y: number, light: number];

/**
 * Appends static architecture to one indexed buffer. Hundreds of small Three
 * geometries plus a merge cost several times more start-up time than writing
 * the final vertices once.
 */
export class MeshWriter {
  private position = new Float32Array(3 * 4096);
  private normal = new Float32Array(3 * 4096);
  private color = new Float32Array(3 * 4096);
  private uv = new Float32Array(2 * 4096);
  private index = new Uint32Array(3 * 8192);
  private vertices = 0;
  private indices = 0;

  get triangles() {
    return this.indices / 3;
  }

  private grow() {
    const wider = (source: Float32Array) => {
      const next = new Float32Array(source.length * 2);
      next.set(source);
      return next;
    };
    this.position = wider(this.position);
    this.normal = wider(this.normal);
    this.color = wider(this.color);
    this.uv = wider(this.uv);
  }

  vertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    tint: Rgb,
    light = 1,
    u = 0,
    v = 0,
  ) {
    const id = this.vertices++;
    const at = id * 3;
    if (at + 3 > this.position.length) this.grow();
    this.position[at] = x;
    this.position[at + 1] = y;
    this.position[at + 2] = z;
    this.normal[at] = nx;
    this.normal[at + 1] = ny;
    this.normal[at + 2] = nz;
    this.color[at] = tint[0] * light;
    this.color[at + 1] = tint[1] * light;
    this.color[at + 2] = tint[2] * light;
    this.uv[id * 2] = u;
    this.uv[id * 2 + 1] = v;
    return id;
  }

  face(a: number, b: number, c: number) {
    if (this.indices + 3 > this.index.length) {
      const next = new Uint32Array(this.index.length * 2);
      next.set(this.index);
      this.index = next;
    }
    this.index[this.indices++] = a;
    this.index[this.indices++] = b;
    this.index[this.indices++] = c;
  }

  /** Flat quad, counter-clockwise when seen from its front. */
  quad(a: Point, b: Point, c: Point, d: Point, tint: Rgb, light = 1, lightTop = light) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = d[0] - a[0];
    const vy = d[1] - a[1];
    const vz = d[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const size = Math.hypot(nx, ny, nz);
    if (!(size > 1e-9)) return;
    nx /= size;
    ny /= size;
    nz /= size;
    const width = Math.hypot(ux, uy, uz) / 40;
    const height = Math.hypot(vx, vy, vz) / 16;
    const i = this.vertex(...a, nx, ny, nz, tint, light);
    this.vertex(...b, nx, ny, nz, tint, light, width);
    this.vertex(...c, nx, ny, nz, tint, lightTop, width, height);
    this.vertex(...d, nx, ny, nz, tint, lightTop, 0, height);
    this.face(i, i + 1, i + 2);
    this.face(i, i + 2, i + 3);
  }

  /** Upright box turned around Y. Its underside is only written on request. */
  box(center: Point, size: Point, yaw: number, tint: Rgb, light = 1, underside = false) {
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const [hx, hy, hz] = [size[0] / 2, size[1] / 2, size[2] / 2];
    const at = (x: number, y: number, z: number): Point => [
      center[0] + x * cos + z * sin,
      center[1] + y,
      center[2] - x * sin + z * cos,
    ];
    const shade = light * 0.72;
    this.quad(
      at(-hx, -hy, hz),
      at(hx, -hy, hz),
      at(hx, hy, hz),
      at(-hx, hy, hz),
      tint,
      shade,
      light,
    );
    this.quad(
      at(hx, -hy, -hz),
      at(-hx, -hy, -hz),
      at(-hx, hy, -hz),
      at(hx, hy, -hz),
      tint,
      shade,
      light,
    );
    this.quad(
      at(hx, -hy, hz),
      at(hx, -hy, -hz),
      at(hx, hy, -hz),
      at(hx, hy, hz),
      tint,
      shade,
      light,
    );
    this.quad(
      at(-hx, -hy, -hz),
      at(-hx, -hy, hz),
      at(-hx, hy, hz),
      at(-hx, hy, -hz),
      tint,
      shade,
      light,
    );
    this.quad(at(-hx, hy, hz), at(hx, hy, hz), at(hx, hy, -hz), at(-hx, hy, -hz), tint, light);
    if (underside)
      this.quad(
        at(-hx, -hy, -hz),
        at(hx, -hy, -hz),
        at(hx, -hy, hz),
        at(-hx, -hy, hz),
        tint,
        shade,
      );
  }

  /** Round member between two points, smooth around and open at both ends. */
  tube(a: Point, b: Point, radius: number, tint: Rgb, light = 1, sides = 6, endRadius = radius) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const length = Math.hypot(dx, dy, dz);
    if (!(length > 1e-6)) return;
    const [tx, ty, tz] = [dx / length, dy / length, dz / length];
    // Any axis that is not parallel to the member gives a stable cross section.
    const flat = Math.abs(ty) < 0.9;
    let [ux, uy, uz] = flat ? [tz, 0, -tx] : [0, tz, -ty];
    const scale = 1 / Math.hypot(ux, uy, uz);
    ux *= scale;
    uy *= scale;
    uz *= scale;
    const wx = ty * uz - tz * uy;
    const wy = tz * ux - tx * uz;
    const wz = tx * uy - ty * ux;
    const first = this.vertices;
    for (let side = 0; side < sides; side++) {
      const angle = (side / sides) * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const nx = ux * cos + wx * sin;
      const ny = uy * cos + wy * sin;
      const nz = uz * cos + wz * sin;
      this.vertex(
        a[0] + nx * radius,
        a[1] + ny * radius,
        a[2] + nz * radius,
        nx,
        ny,
        nz,
        tint,
        light,
      );
      this.vertex(
        b[0] + nx * endRadius,
        b[1] + ny * endRadius,
        b[2] + nz * endRadius,
        nx,
        ny,
        nz,
        tint,
        light,
      );
    }
    for (let side = 0; side < sides; side++) {
      const p = first + side * 2;
      const q = first + ((side + 1) % sides) * 2;
      this.face(p, q, q + 1);
      this.face(p, q + 1, p + 1);
    }
  }

  /** Extrude a section between two radial lines of the bowl. */
  sweep(a: BowlColumn, b: BowlColumn, profile: readonly ProfilePoint[], tint: Rgb) {
    let walked = 0;
    for (let point = 1; point < profile.length; point++) {
      const [o0, y0, light0] = profile[point - 1]!;
      const [o1, y1, light1] = profile[point]!;
      const run = o1 - o0;
      const rise = y1 - y0;
      const length = Math.hypot(run, rise);
      if (!(length > 1e-6)) continue;
      const out = -rise / length;
      const up = run / length;
      const v0 = walked / 16;
      walked += length;
      const v1 = walked / 16;
      const first = this.vertices;
      for (const [column, u] of [
        [a, a.s / 40],
        [b, (b.s < a.s ? a.s + 9 : b.s) / 40],
      ] as const) {
        const nx = column.nx * out;
        const nz = column.nz * out;
        this.vertex(
          column.x + column.nx * o0,
          y0,
          column.z + column.nz * o0,
          nx,
          up,
          nz,
          tint,
          light0,
          u,
          v0,
        );
        this.vertex(
          column.x + column.nx * o1,
          y1,
          column.z + column.nz * o1,
          nx,
          up,
          nz,
          tint,
          light1,
          u,
          v1,
        );
      }
      this.face(first, first + 2, first + 3);
      this.face(first, first + 3, first + 1);
    }
  }

  build(name: string) {
    const geometry = new THREE.BufferGeometry();
    geometry.name = name;
    const count = this.vertices;
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(this.position.slice(0, count * 3), 3),
    );
    // Four signed bytes hold a matte surface's normal, padding included.
    const normals = new Int8Array(count * 4);
    for (let vertex = 0; vertex < count; vertex++)
      for (let axis = 0; axis < 3; axis++)
        normals[vertex * 4 + axis] = Math.round(this.normal[vertex * 3 + axis]! * 127);
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 4, true));
    geometry.setAttribute("color", new THREE.BufferAttribute(this.color.slice(0, count * 3), 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(this.uv.slice(0, count * 2), 2));
    geometry.setIndex(
      new THREE.BufferAttribute(
        count > 65_535
          ? this.index.slice(0, this.indices)
          : Uint16Array.from(this.index.subarray(0, this.indices)),
        1,
      ),
    );
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}
