import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FIELD_X, FIELD_Z } from "./sim-rules";

const CROWD_BASE = 3.2;
const CROWD_HEIGHT = 1.8;
const ATLAS_ROWS = 20;
const ROW_PITCH = 0.72;

/** Four stands of upright rows share one surface. Each maps the whole supporter atlas
 * so home/away sections do not appear as identical repeating blocks. */
export function crowdBackdropRing(rings: number) {
  // The last concrete step is at 0.55 + rings * 1.45. Supporters reach one
  // standing height above it; anything taller seats people in the open sky.
  const height = CROWD_HEIGHT + rings * 1.45 - CROWD_BASE + 0.55,
    depth = rings * 1.5;
  const y = CROWD_BASE + height * 0.5;
  // Shallow stands show fewer atlas rows instead of squashing all twenty.
  const rows = Math.min(ATLAS_ROWS, Math.round(height / ROW_PITCH));
  const panels: THREE.BufferGeometry[] = [];
  for (const axis of ["z", "x"] as const) {
    const width = axis === "z" ? FIELD_X * 2 + 24 : FIELD_Z * 2 + 18;
    const edge = axis === "z" ? FIELD_Z + 6.5 + depth * 0.5 : FIELD_X + 9.5 + depth * 0.5;
    for (const side of [-1, 1]) {
      // Face the pitch on each row. A single sloping quad shears heads at the corner flags.
      for (let row = 0; row < rows; row++) {
        const panel = new THREE.PlaneGeometry(width, height / rows);
        const mid = (row + 0.5) / rows - 0.5;
        const position = panel.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < position.count; i++)
          position.setZ(i, mid * depth + ((position.getY(i) * depth) / height) * 0.16);
        panel.translate(0, mid * height, 0);
        panel.computeVertexNormals();
        const uv = panel.getAttribute("uv") as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setY(i, (row + uv.getY(i)) / ATLAS_ROWS);
        // The atlas ends in the visitors' block: only the two stands that meet
        // at their corner, far and left, show that end of it.
        const [from, to] = side > 0 ? [0.77, 0] : axis === "z" ? [0, 0.91] : [1, 0.24];
        for (let i = 0; i < uv.count; i++) uv.setX(i, from! + (to! - from!) * uv.getX(i));
        panel.rotateY(axis === "z" ? (side > 0 ? 0 : Math.PI) : (side * Math.PI) / 2);
        panel.translate(axis === "x" ? side * edge : 0, y, axis === "z" ? side * edge : 0);
        panels.push(panel);
      }
    }
  }
  const geometry = mergeGeometries(panels)!;
  panels.forEach((panel) => panel.dispose());
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
