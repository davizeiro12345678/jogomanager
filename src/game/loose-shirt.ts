import * as THREE from "three";
import type { Proportions } from "./player-model";
import { refreshSurfaceNormals } from "./rig-geometry";

/** Lowest point of the hem below the waist line, in pelvis heights. */
export const LOOSE_HEM = 0.66;

/**
 * The part of a match shirt that hangs outside the shorts. It starts on the
 * sewn jersey, falls straight from the widest point it passes and keeps a
 * constant clearance over the shorts, whose skin weights it shares.
 *
 * `shirt` and the result live in the lumbar joint's space; `shorts` in the
 * pelvis', half a pelvis height below it.
 */
export function looseShirtHem(
  P: Pick<Proportions, "hipH" | "hipW" | "chestD">,
  shirt: THREE.BufferGeometry,
  shorts: THREE.BufferGeometry,
  seed: number,
): THREE.BufferGeometry {
  const jersey = shirt.getAttribute("position");
  const jerseyNormal = shirt.getAttribute("normal");
  const jerseyColor = shirt.getAttribute("color") as THREE.BufferAttribute | undefined;
  const rows = (shirt.userData["surfaceSeams"] as readonly (readonly [number, number])[]).map(
    ([first]) => first,
  );
  const columns = rows[1]! - rows[0]! - 1;
  const top = P.hipH * 0.72;
  const levels = 9;
  const phase = ((seed >>> 0) % 628) / 100;

  /** Farthest reach of the shorts around each column, at any covered height. */
  const cloth = shorts.getAttribute("position");
  const reach = new Float32Array(columns).fill(0);
  for (let i = 0; i < cloth.count; i++) {
    const y = cloth.getY(i) - P.hipH * 0.5;
    if (y > 0.002 || y < -P.hipH * (LOOSE_HEM + 0.2)) continue;
    const angle = Math.atan2(cloth.getX(i), cloth.getZ(i));
    const radius = Math.hypot(cloth.getX(i), cloth.getZ(i));
    const column = Math.round((angle / (Math.PI * 2)) * columns);
    for (let near = -2; near <= 2; near++) {
      const slot = (((column + near) % columns) + columns) % columns;
      reach[slot] = Math.max(reach[slot]!, radius);
    }
  }

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const direction = new THREE.Vector2();
  /** Normal and tint of the sewn shirt where the hem leaves it, per column. */
  const seam: { normal: THREE.Vector3; tint: number }[] = [];
  {
    let row = 0;
    while (row < rows.length - 2 && jersey.getY(rows[row + 1]!) < top) row++;
    const low = rows[row]!;
    const high = rows[row + 1]!;
    const mix = (top - jersey.getY(low)) / Math.max(1e-6, jersey.getY(high) - jersey.getY(low));
    for (let column = 0; column <= columns; column++) {
      const at = (
        attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
        axis: number,
      ) =>
        THREE.MathUtils.lerp(
          attribute.getComponent(low + column, axis),
          attribute.getComponent(high + column, axis),
          mix,
        );
      seam.push({
        normal: new THREE.Vector3(at(jerseyNormal, 0), at(jerseyNormal, 1), at(jerseyNormal, 2)),
        tint: jerseyColor ? at(jerseyColor, 0) : 1,
      });
    }
  }
  for (let level = 0; level <= levels + 1; level++) {
    // The last ring turns under, so a lifted hem shows cloth thickness.
    const under = level > levels;
    const t = Math.min(1, level / levels);
    for (let column = 0; column <= columns; column++) {
      const turn = column === columns ? 0 : column;
      const sample = (y: number) => {
        let row = 0;
        while (row < rows.length - 2 && jersey.getY(rows[row + 1]!) < y) row++;
        const low = rows[row]! + turn;
        const high = rows[row + 1]! + turn;
        const mix = THREE.MathUtils.clamp(
          (y - jersey.getY(low)) / Math.max(1e-6, jersey.getY(high) - jersey.getY(low)),
          0,
          1,
        );
        return direction.set(
          THREE.MathUtils.lerp(jersey.getX(low), jersey.getX(high), mix),
          THREE.MathUtils.lerp(jersey.getZ(low), jersey.getZ(high), mix),
        );
      };
      const start = sample(top);
      const angle = Math.atan2(start.x, start.y);
      const from = start.length();
      const side = Math.sin(angle) ** 2;
      // Longer behind, cut up at the hips, like a real match shirt.
      const end = -P.hipH * (LOOSE_HEM - side ** 2 * 0.13 - 0.035 * (1 + Math.cos(angle)));
      const y = top + (end - top) * t;
      const slot = ((Math.round((angle / (Math.PI * 2)) * columns) % columns) + columns) % columns;
      const over = reach[slot]! + 0.011;
      const body = sample(Math.max(y, 0)).length() + 0.0009;
      const fall = THREE.MathUtils.smoothstep(t, 0.02, 0.62);
      const hang = THREE.MathUtils.lerp(from + 0.0009, Math.max(over, from * 0.97), fall);
      const folds =
        (Math.cos(angle * 5 + phase + t * 0.8) * 0.006 +
          Math.cos(angle * 9 - phase * 1.7) * 0.0035) *
        THREE.MathUtils.smoothstep(t, 0.25, 1);
      const radius = Math.max(body, hang + folds, under ? 0 : over * fall) - (under ? 0.0045 : 0);
      positions.push(Math.sin(angle) * radius, y + (under ? 0.006 : 0), Math.cos(angle) * radius);
      uvs.push(column / columns, 1 - t);
      const stitch = level === levels || under ? 0.8 : level === levels - 1 ? 0.93 : 1;
      const valley = 1 + folds * 20;
      const inherited = THREE.MathUtils.lerp(seam[column]!.tint, 1, Math.min(1, t * 1.6));
      const tone = THREE.MathUtils.clamp(
        inherited * stitch * Math.min(1, valley) * (1 - t * 0.05),
        0.55,
        1,
      );
      colors.push(tone, tone, tone);
    }
  }
  const stride = columns + 1;
  for (let level = 0; level <= levels; level++)
    for (let column = 0; column < columns; column++) {
      const a = level * stride + column;
      const b = a + stride;
      // Columns follow the jersey, whose winding decides which way is out.
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Outward check on the first face: mirrored section angles flip the winding.
  const normal = geometry.getAttribute("normal");
  const middle = stride * 3;
  if (
    normal.getX(middle) * positions[middle * 3]! +
      normal.getZ(middle) * positions[middle * 3 + 2]! <
    0
  ) {
    const index = geometry.index!;
    for (let i = 0; i < index.count; i += 3) {
      const first = index.getX(i);
      index.setX(i, index.getX(i + 1));
      index.setX(i + 1, first);
    }
    geometry.computeVertexNormals();
  }
  geometry.userData["surfaceSeams"] = Array.from({ length: levels + 2 }, (_, level) => [
    level * stride,
    level * stride + columns,
  ]);
  refreshSurfaceNormals(geometry);
  // Two cloths meet at the first ring. Sharing the jersey's own normal there
  // keeps the light continuous instead of drawing a belt across the shirt.
  const normals = geometry.getAttribute("normal");
  const blended = new THREE.Vector3();
  for (let level = 0; level < 4; level++)
    for (let column = 0; column <= columns; column++) {
      const i = level * stride + column;
      blended
        .set(normals.getX(i), normals.getY(i), normals.getZ(i))
        .lerp(seam[column]!.normal, 1 - level / 4)
        .normalize();
      normals.setXYZ(i, blended.x, blended.y, blended.z);
    }
  return geometry;
}

/** Contact shade that the hanging hem drops on the shorts below it. */
export function shadeUnderHem(shorts: THREE.BufferGeometry, hipH: number) {
  const position = shorts.getAttribute("position");
  const color = shorts.getAttribute("color") as THREE.BufferAttribute;
  const hem = hipH * (0.5 - LOOSE_HEM);
  for (let i = 0; i < position.count; i++) {
    const below = (hem - position.getY(i)) / hipH;
    const shade = 1 - 0.34 * (1 - THREE.MathUtils.smoothstep(below, -0.05, 0.42));
    color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade);
  }
}
