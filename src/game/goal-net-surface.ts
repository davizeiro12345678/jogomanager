import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FIELD_X, type SimView } from "./sim";
import { NetDynamics, rearNetImpact, type NetBall } from "./net-dynamics";
type Face = "back" | "left" | "right" | "roof";
function panelSpec(side: number, face: Face) {
  const position: [number, number, number] =
    face === "back"
      ? [side * 1.9, 1.22, 0]
      : face === "roof"
        ? [side * 0.95, 2.44, 0]
        : [side * 0.95, 1.22, face === "left" ? -3.66 : 3.66];
  const rotation: [number, number, number] =
    face === "back"
      ? [0, (side * Math.PI) / 2, 0]
      : face === "roof"
        ? [-Math.PI / 2, 0, 0]
        : [0, face === "left" ? Math.PI : 0, 0];
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation));
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    quaternion,
    new THREE.Vector3(1, 1, 1),
  );
  return {
    position,
    width: face === "back" ? 7.32 : 1.9,
    height: face === "roof" ? 7.32 : 2.44,
    inverse: quaternion.clone().invert(),
    matrix,
    normalMatrix: new THREE.Matrix3().getNormalMatrix(matrix),
  };
}

// PlaneGeometry owns contiguous Float32 positions/normals and distinct indices
// per triangle. Keep Three.js's face order, area weighting, and Float32 stores.
function updatePanelNormals(
  indices: Uint16Array | Uint32Array,
  positions: Float32Array,
  normals: Float32Array,
) {
  normals.fill(0);
  for (let triangle = 0; triangle < indices.length; triangle += 3) {
    const a = indices[triangle]! * 3;
    const b = indices[triangle + 1]! * 3;
    const c = indices[triangle + 2]! * 3;
    const bx = positions[b]!;
    const by = positions[b + 1]!;
    const bz = positions[b + 2]!;
    const cbX = positions[c]! - bx;
    const cbY = positions[c + 1]! - by;
    const cbZ = positions[c + 2]! - bz;
    const abX = positions[a]! - bx;
    const abY = positions[a + 1]! - by;
    const abZ = positions[a + 2]! - bz;
    const x = cbY * abZ - cbZ * abY;
    const y = cbZ * abX - cbX * abZ;
    const z = cbX * abY - cbY * abX;
    for (let vertex = triangle; vertex < triangle + 3; vertex++) {
      const offset = indices[vertex]! * 3;
      normals[offset] = normals[offset]! + x;
      normals[offset + 1] = normals[offset + 1]! + y;
      normals[offset + 2] = normals[offset + 2]! + z;
    }
  }
  for (let offset = 0; offset < normals.length; offset += 3) {
    const x = normals[offset]!;
    const y = normals[offset + 1]!;
    const z = normals[offset + 2]!;
    const inverseLength = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    normals[offset] = x * inverseLength;
    normals[offset + 1] = y * inverseLength;
    normals[offset + 2] = z * inverseLength;
  }
}

/** Four independent original cloth fields share one GPU surface. Texture
 * repetition is baked into each panel's UVs; contacts and wave cadence stay
 * independent. The caller owns all generated buffers. */
export function createGoalNetSurface(
  side: number,
  quality: "alta" | "media" | "baixa",
  sim: SimView,
) {
  const localBefore = new THREE.Vector3(),
    localBall = new THREE.Vector3();
  let previous: NetBall | null = null,
    lastFlight: NetBall | null = null,
    approach = 0,
    goalCount: number,
    meshTime = 0,
    normalTime = 0;

  const cols = quality === "alta" ? 28 : quality === "media" ? 18 : 10;
  const rows = quality === "alta" ? 16 : quality === "media" ? 10 : 6;
  goalCount = side > 0 ? sim.stats.home.goals : sim.stats.away.goals;
  const sag = new Float32Array((cols + 1) * (rows + 1));
  for (let y = 0; y <= rows; y++)
    for (let x = 0; x <= cols; x++)
      sag[y * (cols + 1) + x] =
        -0.12 * Math.sin((Math.PI * x) / cols) * Math.sin((Math.PI * y) / rows);
  let offset = 0;
  const panels = (["back", "left", "right", "roof"] as Face[]).map((face) => {
    const spec = panelSpec(side, face),
      geometry = new THREE.PlaneGeometry(spec.width, spec.height, cols, rows);
    const panel = {
      face,
      spec,
      geometry,
      offset,
      wave: new NetDynamics(cols, rows, quality === "alta"),
    };
    offset += geometry.getAttribute("position").count;
    return panel;
  });
  const parts = panels.map(({ face, spec, geometry }) => {
    const part = geometry.clone().applyMatrix4(spec.matrix),
      uv = part.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * (face === "back" ? 14 : 4), uv.getY(i) * (face === "roof" ? 14 : 5));
    return part;
  });
  const geometry = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  // Bound the whole cloth once. Simulated displacement stays within
  // [-0.18, 0.85] m; sagging adds at most 0.12 m. A 1.1 m envelope allows
  // Three.js frustum culling without invalidating dynamic goal reactions.
  // No per-frame sphere traversal or allocations are needed.
  geometry.computeBoundingSphere();
  if (geometry.boundingSphere) geometry.boundingSphere.radius += 1.1;
  (geometry.getAttribute("position") as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  (geometry.getAttribute("normal") as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  function update(sim: SimView, dt: number, time: number, lit = true) {
    const output = geometry.getAttribute("position") as THREE.BufferAttribute;
    const normals = geometry.getAttribute("normal") as THREE.BufferAttribute;
    const b = sim.visualBall ?? sim.ball;
    const prior = previous;
    if (side * b.vx > 4 && side * b.x > FIELD_X - 20 && Math.abs(b.z) < 5) lastFlight = { ...b };
    const goals = side > 0 ? sim.stats.home.goals : sim.stats.away.goals;
    const depth = side * b.x - FIELD_X;
    const reachesNet = depth > -5 && depth < 2;
    // The drawn velocity fades between snapshots, long before the drawn ball gets
    // to the net. Remember how hard the shot came in for when it does.
    const inbound = side * b.vx;
    if (inbound > 4 && depth > -20 && Math.abs(b.z) < 5)
      approach = Math.max(approach, Math.hypot(b.vx, b.vz));
    else if (depth <= -20 || (inbound <= 0 && depth < -1)) approach = 0;
    const settled = prior !== null && approach > 0 && inbound <= 1 && depth > 0.1 && depth < 2;
    let struck = false;
    meshTime += dt;
    normalTime += dt;
    const updateMesh = meshTime >= 1 / 30;
    // Cords lit as round threads never read the normal of the cloth.
    const normalChanged = lit && updateMesh && normalTime >= 1 / 15;
    if (updateMesh) meshTime %= 1 / 30;
    if (normalChanged) normalTime %= 1 / 15;
    for (const panel of panels) {
      const { face, spec, geometry, wave } = panel;
      // Before contact revision 10 the match restarts as soon as it scores, so
      // the ball never gets here. A confirmed score then
      // excites the cloth, using the last incoming trajectory when available.
      // Mounting an old replay score never triggers a spurious goal impact.
      if (goals > goalCount && face === "back" && !reachesNet) {
        const flight = lastFlight;
        const speed = flight ? Math.hypot(flight.vx, flight.vz) : 12;
        const depth = flight ? Math.max(0, side * (side * (FIELD_X + 1.72) - flight.x)) : 0;
        const travel =
          flight && side * flight.vx > 1 ? Math.min(0.4, depth / Math.abs(flight.vx)) : 0;
        const z = THREE.MathUtils.clamp((flight?.z ?? 0) + (flight?.vz ?? 0) * travel, -3.3, 3.3);
        const height = THREE.MathUtils.clamp(flight?.height ?? 1, 0.22, 2.22);
        wave.impact(0.5 - (side * z) / 7.32, 1 - height / 2.44, speed);
        lastFlight = null;
      }
      if (prior) {
        let impact = face === "back" ? rearNetImpact(prior, b, side, FIELD_X) : null;
        // The deepest pose can fall between two snapshots: use where it stopped.
        if (!impact && face === "back" && settled && depth > 1.2 && side * (b.x - prior.x) <= 0)
          impact = { u: 0.5 - (side * b.z) / 7.32, v: 1 - b.height / 2.44, speed: 0 };
        if (face !== "back") {
          const project = (target: THREE.Vector3, ball: NetBall) =>
            target
              .set(
                ball.x - side * FIELD_X - spec.position[0],
                ball.height - spec.position[1],
                ball.z - spec.position[2],
              )
              .applyQuaternion(spec.inverse);
          project(localBefore, prior);
          project(localBall, b);
          const delta = localBall.z - localBefore.z;
          if (localBefore.z < -0.12 && localBall.z >= -0.12 && delta < 5) {
            const alpha = (-0.12 - localBefore.z) / delta;
            const x = THREE.MathUtils.lerp(localBefore.x, localBall.x, alpha);
            const y = THREE.MathUtils.lerp(localBefore.y, localBall.y, alpha);
            if (Math.abs(x) < spec.width / 2 && Math.abs(y) < spec.height / 2)
              impact = {
                u: x / spec.width + 0.5,
                v: 0.5 - y / spec.height,
                speed: Math.max(Math.hypot(b.vx, b.vz), Math.hypot(prior.vx, prior.vz)),
              };
          }
        }
        if (impact) {
          struck = true;
          wave.impact(impact.u, impact.v, Math.max(impact.speed, approach));
        }
      }
      const strength = sim.wind?.strength01 ?? 0.25;
      const normalWind =
        face === "back"
          ? Math.abs(sim.wind?.x ?? 0)
          : face === "roof"
            ? strength * 0.2
            : Math.abs(sim.wind?.z ?? 0);
      wave.step(dt, time, Math.min(1, normalWind));
      if (!updateMesh) continue;
      const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
      const local = positions.array as Float32Array;
      const merged = output.array as Float32Array;
      const m = spec.matrix.elements;
      // Each panel is an affine plane. Transform its Float32 positions directly
      // instead of decoding every vertex through Vector3.fromBufferAttribute.
      for (let index = 0; index < positions.count; index++) {
        const localIndex = index * 3;
        const mergedIndex = (panel.offset + index) * 3;
        const x = local[localIndex]!;
        const y = local[localIndex + 1]!;
        const z = Math.fround(sag[index]! + wave.displacement[index]!);
        local[localIndex + 2] = z;
        merged[mergedIndex] = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
        merged[mergedIndex + 1] = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
        merged[mergedIndex + 2] = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
      }
      positions.needsUpdate = true;
      output.needsUpdate = true;
      if (normalChanged) {
        const panelNormals = geometry.getAttribute("normal") as THREE.BufferAttribute;
        const localNormals = panelNormals.array as Float32Array;
        updatePanelNormals(geometry.index!.array as Uint16Array | Uint32Array, local, localNormals);
        panelNormals.needsUpdate = true;
        const mergedNormals = normals.array as Float32Array;
        const n = spec.normalMatrix.elements;
        for (let index = 0; index < positions.count; index++) {
          const localIndex = index * 3;
          const mergedIndex = (panel.offset + index) * 3;
          const x = localNormals[localIndex]!;
          const y = localNormals[localIndex + 1]!;
          const z = localNormals[localIndex + 2]!;
          const nx = n[0]! * x + n[3]! * y + n[6]! * z;
          const ny = n[1]! * x + n[4]! * y + n[7]! * z;
          const nz = n[2]! * x + n[5]! * y + n[8]! * z;
          const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          mergedNormals[mergedIndex] = nx / length;
          mergedNormals[mergedIndex + 1] = ny / length;
          mergedNormals[mergedIndex + 2] = nz / length;
        }
        normals.needsUpdate = true;
      }
    }
    if (struck) approach = 0;
    goalCount = goals;
    if (!previous) previous = { ...b };
    else Object.assign(previous, b);
  }
  return {
    panels,
    geometry,
    update,
    dispose() {
      geometry.dispose();
      for (const panel of panels) panel.geometry.dispose();
    },
  };
}

/** Seconds a net takes to hang still again after the ball has left it. */
const SETTLES = 1.5;

/**
 * Lets a net out of the picture rest: the cloth is cosmetic and nothing else
 * reads it. It wakes for the lens, for a ball that can reach it and for a goal
 * scored in it, and it goes back to sleep only once it hangs still.
 */
export function restingNet(
  side: number,
  surface: Pick<ReturnType<typeof createGoalNetSurface>, "update">,
) {
  let drawn = false;
  let calm = 0;
  // Enough for the very first step to give the flat panels their sag.
  let idle = 0.05;
  let goals = -1;
  return {
    /** The mesh was drawn in this frame. */
    seen: () => void (drawn = true),
    tick(sim: SimView, dt: number, time: number, lit = true) {
      const scored = side > 0 ? sim.stats.home.goals : sim.stats.away.goals;
      const { x } = sim.visualBall ?? sim.ball;
      idle += dt;
      calm = scored !== goals || side * x > FIELD_X - 25 ? 0 : calm + dt;
      goals = scored;
      if (drawn || calm < SETTLES) {
        // The rest it had is not played back: a long step would whip the cloth.
        surface.update(sim, Math.min(idle, Math.max(dt, 0.05)), time, lit);
        idle = 0;
      }
      drawn = false;
    },
  };
}
