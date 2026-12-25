import * as THREE from "three";
import { FIELD_X, FIELD_Z } from "./sim-rules";
import { BOWL_FRONT, bowlLayout, pressBox } from "./stadium-bowl-layout";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** How far the full roof reaches forward over the rows it used to start behind. */
export const roofOverhang = (rings: number) => rings * 0.9;

export type SunwardEdge = Readonly<{
  x: number;
  y: number;
  z: number;
  turn: number;
  /** Top front edge of the press rooms, which stand along the long sides only. */
  rooms?: Readonly<{ y: number; z: number }>;
}>;

/** Inner edge of the full roof on both axes and the height of its underside. */
export function stadiumRoofEdge(rings: number) {
  const reach = 7 + rings * 1.5 - roofOverhang(rings);
  return { x: FIELD_X + reach, z: FIELD_Z + reach, y: 8.4 + rings * 1.45 };
}

/** The last thing the sun clears on its way to the pitch: the top of the full
 * roof's front edge, or the back of an open stand, whose corners `turn` by that
 * radius. A partial roof hangs over the far side, away from the sun. */
export function sunwardEdge(
  rings: number,
  covered: boolean,
  modelled = true,
  rooms = false,
): SunwardEdge {
  // A slab cuts the roof's inner corner at 45 degrees; an arc of six metres fits it.
  if (covered) return { ...stadiumRoofEdge(rings), y: 9.33 + rings * 1.45, turn: 6 };
  const { topY, maxOffset } = bowlLayout(rings);
  const edge = modelled
    ? {
        x: BOWL_FRONT.x + maxOffset,
        z: BOWL_FRONT.z + maxOffset,
        y: topY + 1.15,
        turn: BOWL_FRONT.radius + maxOffset,
      }
    : // Boxed terraces are one square slope; the crowd card tops its last step.
      {
        x: FIELD_X + 9.5 + maxOffset,
        z: FIELD_Z + 6.5 + maxOffset,
        y: 2.35 + rings * 1.45,
        turn: 0,
      };
  if (!rooms) return edge;
  // They look over the parapet of the bowl, or stand nearer than the back of the boxes.
  const box = pressBox(rings, modelled);
  return { ...edge, rooms: { y: box.y + box.height / 2, z: box.z - box.depth / 2 } };
}

/** Closed steel box sections, authored in metres and baked into one draw.
 * Cantilevers terminate over the front rows; their rear columns meet the
 * ground instead of hanging several metres above the terrace. */
export function stadiumRoofStructure(
  rings: number,
  fieldX: number,
  fieldZ: number,
  part: "all" | "permanent" | "camera-side" | "far" = "all",
) {
  const pieces: THREE.BufferGeometry[] = [];
  const outer = 9 + rings * 1.5;
  const terrace = 2 + rings * 1.45;
  const roof = terrace + 7;
  const front = -2 - roofOverhang(rings);
  const middle = (front + 3.5) / 2;
  const up = new THREE.Vector3(0, 1, 0);
  const beam = (a: THREE.Vector3, b: THREE.Vector3, thickness: number, nearCamera = false) => {
    if (part === "camera-side" && !nearCamera) return;
    if (part === "permanent" && nearCamera) return;
    const delta = b.clone().sub(a);
    const geometry = new THREE.BoxGeometry(thickness, delta.length(), thickness);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, delta.normalize()));
    geometry.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    pieces.push(geometry);
  };
  const truss = (along: number, sign: number, endStand: boolean) => {
    // The camera-facing +Z cantilever can occlude the TV lens independently
    // of its roof slab. Keep it visible for all other camera positions.
    const beamTruss = (a: THREE.Vector3, b: THREE.Vector3, thickness: number) =>
      beam(a, b, thickness, sign === 1 && !endStand);
    const point = (across: number, y: number) =>
      endStand
        ? new THREE.Vector3(sign * (fieldX + outer + across), y, along)
        : new THREE.Vector3(along, y, sign * (fieldZ + outer + across));
    const rear = point(3.5, roof - 0.6);
    const lower = point(3.5, roof - 2.7);
    const tip = point(front, roof - 0.6);
    beamTruss(point(3.5, 0), rear, 0.34);
    beamTruss(rear, tip, 0.24);
    beamTruss(lower, tip, 0.24);
    // The intermediate vertical and two triangles transmit the cantilever load.
    const middleTop = point(middle, roof - 0.6);
    const middleBottom = point(middle, roof - 1.65);
    beamTruss(middleTop, middleBottom, 0.12);
    beamTruss(lower, middleTop, 0.12);
    beamTruss(rear, middleBottom, 0.12);
  };
  // A ground with one covered stand carries its roof over the far side only.
  const far = part === "far";
  for (const sign of far ? [-1] : [-1, 1]) {
    for (let i = -5; i <= 5; i++) truss((i * (fieldX * 2 + 20)) / 10, sign, false);
    if (!far) for (let i = -3; i <= 3; i++) truss((i * (fieldZ * 2 + 14)) / 6, sign, true);
    beam(
      new THREE.Vector3(-fieldX - 10, roof - 0.6, sign * (fieldZ + outer + front)),
      new THREE.Vector3(fieldX + 10, roof - 0.6, sign * (fieldZ + outer + front)),
      0.14,
      sign === 1,
    );
    if (far) continue;
    beam(
      new THREE.Vector3(sign * (fieldX + outer + front), roof - 0.6, -fieldZ - 7),
      new THREE.Vector3(sign * (fieldX + outer + front), roof - 0.6, fieldZ + 7),
      0.14,
    );
  }
  const geometry = mergeGeometries(pieces, false)!;
  pieces.forEach((piece) => piece.dispose());
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Six stair risers per terrace row. This is also the seat exclusion
 * contract, so an aisle never intersects the spectator's chair plane. */
export const STADIUM_AISLE_WIDTH = 1.1;
export const STADIUM_STAIR_SUBSTEPS = 6;
export function stadiumAisleCenters(fieldX: number) {
  return [-2, -1, 0, 1, 2].map((sector) => (sector * (fieldX * 2 + 30)) / 6);
}

export function stadiumSeatFront(width: number, height: number, aisleCenters: number[]) {
  const pieces: THREE.BufferGeometry[] = [];
  let start = -width / 2;
  for (const center of [...aisleCenters, width / 2 + STADIUM_AISLE_WIDTH / 2]) {
    const end = center - STADIUM_AISLE_WIDTH / 2;
    if (end > start) {
      const panel = new THREE.PlaneGeometry(end - start, height);
      panel.translate((start + end) / 2, 0, 0);
      const uv = panel.getAttribute("uv");
      for (let i = 0; i < uv.count; i++)
        uv.setX(i, (start + width / 2 + uv.getX(i) * (end - start)) / width);
      pieces.push(panel);
    }
    start = center + STADIUM_AISLE_WIDTH / 2;
  }
  const geometry = mergeGeometries(pieces, false)!;
  pieces.forEach((piece) => piece.dispose());
  geometry.computeBoundingBox();
  return geometry;
}
