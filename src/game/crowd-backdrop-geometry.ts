import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FIELD_X, FIELD_Z } from "./sim-rules";

/** Four raked panels share one surface. Each maps the whole supporter atlas
 * so home/away sections do not appear as identical repeating blocks. */
export function crowdBackdropRing(rings: number, stepped = false) {
  const height = Math.max(9, rings * 1.45 + 0.6),
    depth = rings * 1.5;
  const y = 3.2 + height * 0.5;
  const panels: THREE.BufferGeometry[] = [];
  for (const axis of ["z", "x"] as const) {
    const width = axis === "z" ? FIELD_X * 2 + 24 : FIELD_Z * 2 + 18;
    const edge = axis === "z" ? FIELD_Z + 6.5 + depth * 0.5 : FIELD_X + 9.5 + depth * 0.5;
    for (const side of [-1, 1]) {
      // Face the pitch on each row. A single sloping quad shears heads at the corner flags.
      const rows = stepped ? 20 : 1;
      for (let row = 0; row < rows; row++) {
        const panel = new THREE.PlaneGeometry(width, height / rows);
        const mid = (row + 0.5) / rows - 0.5;
        const position = panel.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < position.count; i++)
          position.setZ(
            i,
            mid * depth + ((position.getY(i) * depth) / height) * (stepped ? 0.16 : 1),
          );
        panel.translate(0, mid * height, 0);
        panel.computeVertexNormals();
        const uv = panel.getAttribute("uv") as THREE.BufferAttribute;
        if (stepped) for (let i = 0; i < uv.count; i++) uv.setY(i, (row + uv.getY(i)) / rows);
        if (side > 0) for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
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
