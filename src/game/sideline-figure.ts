import * as THREE from "three";

/** Shared silhouettes for touchline staff. Every profile is a lathe flattened
 * front to back by the caller, so people keep shoulders, a waist and a neck at
 * the same triangle cost as the capsules they replace. */
const point = (radius: number, height: number) => new THREE.Vector2(radius, height);

/** Jacket from hem to collar, centred on its own middle, 0.66 m tall. */
export const STAFF_TORSO_PROFILE: THREE.Vector2[] = [
  point(0.001, -0.33),
  point(0.168, -0.32),
  point(0.165, -0.12),
  point(0.2, 0.12),
  point(0.198, 0.23),
  point(0.075, 0.31),
  point(0.052, 0.36),
];
/** Front-to-back flattening of the jacket. */
export const STAFF_TORSO_DEPTH = 0.64;

export type SidelineFigure = Readonly<{
  /** Full standing height in metres. */
  h: number;
  torso: string;
  legs: string;
  skin?: string;
  hair?: string;
  /** Reflective band of a steward's vest. */
  band?: string;
  kneel?: boolean;
  camera?: boolean;
}>;

function painted(geometry: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const tint = new THREE.Color(color);
  const count = geometry.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) tint.toArray(colors, i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** A tapered limb between two points. */
function limb(
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  top: number,
  bottom: number,
): THREE.BufferGeometry {
  const start = new THREE.Vector3(...from);
  const axis = new THREE.Vector3(...to).sub(start);
  const geometry = new THREE.CylinderGeometry(bottom, top, axis.length(), 5, 1);
  geometry.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize()),
  );
  return geometry.translate(...start.addScaledVector(axis, 0.5).toArray());
}

/** Static touchline person, facing -Z, feet at y = 0. Caller merges and disposes. */
export function sidelineFigureParts(o: SidelineFigure): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const skin = o.skin ?? "#c98f62";
  const add = (geometry: THREE.BufferGeometry, color: string) =>
    parts.push(painted(geometry, color));
  const hip = o.kneel ? 0.42 : 0.86;
  const lean = o.kneel ? 0.16 : 0;
  const chest = hip + 0.31;
  const jacket = () => new THREE.LatheGeometry(STAFF_TORSO_PROFILE, 8);
  const place = (geometry: THREE.BufferGeometry) =>
    geometry.rotateX(-lean).translate(0, chest, -lean * 0.4);
  add(place(jacket().scale(1, 1, STAFF_TORSO_DEPTH)), o.torso);
  if (o.band)
    add(
      place(
        new THREE.CylinderGeometry(0.19, 0.178, 0.055, 8, 1, true).scale(
          1.02,
          1,
          STAFF_TORSO_DEPTH + 0.03,
        ),
      ),
      o.band,
    );
  const headY = chest + 0.5;
  const headZ = -lean * 1.3;
  add(new THREE.SphereGeometry(0.1, 7, 5).scale(0.92, 1.2, 1).translate(0, headY, headZ), skin);
  add(
    new THREE.SphereGeometry(0.108, 7, 3, 0, Math.PI * 2, 0, Math.PI * 0.5)
      .scale(0.94, 1.14, 1.02)
      .rotateX(0.28)
      .translate(0, headY + 0.012, headZ + 0.008),
    o.hair ?? "#1d1613",
  );
  for (const side of [-1, 1]) {
    const shoulder: [number, number, number] = [side * 0.185, chest + 0.2, -lean * 0.8];
    const elbow: [number, number, number] = o.camera
      ? [side * 0.25, chest + 0.02, -0.2 - lean]
      : [side * 0.235, chest - 0.07, 0.02];
    const wrist: [number, number, number] = o.camera
      ? [side * 0.09, headY - 0.06, -0.3 - lean]
      : [side * 0.1, chest - 0.2, -0.17];
    add(limb(shoulder, elbow, 0.062, 0.05), o.torso);
    add(limb(elbow, wrist, 0.048, 0.036), o.camera ? o.torso : skin);
    if (o.kneel) {
      // One knee on the ground, the other foot planted.
      const front = side > 0;
      const knee: [number, number, number] = front ? [0.11, 0.44, -0.36] : [-0.1, 0.07, -0.16];
      const foot: [number, number, number] = front ? [0.11, 0.06, -0.36] : [-0.1, 0.06, 0.26];
      add(limb([side * 0.09, hip, 0], knee, 0.092, 0.07), o.legs);
      add(limb(knee, foot, 0.066, 0.05), o.legs);
      add(new THREE.BoxGeometry(0.09, 0.07, 0.22).translate(foot[0], 0.035, foot[2]), "#14171b");
    } else {
      add(limb([side * 0.088, hip, 0], [side * 0.1, 0.06, 0.01], 0.094, 0.056), o.legs);
      add(
        new THREE.BoxGeometry(0.095, 0.075, 0.25).translate(side * 0.1, 0.037, -0.045),
        "#14171b",
      );
    }
  }
  if (o.camera) {
    const camY = headY - 0.01;
    add(new THREE.BoxGeometry(0.17, 0.13, 0.12).translate(0, camY, headZ - 0.17), "#22262b");
    add(
      new THREE.CylinderGeometry(0.075, 0.052, 0.34, 8)
        .rotateX(-Math.PI / 2)
        .translate(0, camY, headZ - 0.39),
      "#15181c",
    );
  }
  // Authored at 1.74 m from sole to crown.
  const scale = o.h / 1.74;
  parts.forEach((geometry) => geometry.scale(scale, scale, scale));
  return parts;
}
