import { expect, it } from "vitest";
import * as THREE from "three";
import { createLowPlayerGeometries } from "./player-lod-geometry";
import { LowShortsAnimator } from "./player-lod-shorts";
import { lookFor, lookWithPhysique, lowDetailBodyFor, proportionsFor } from "./player-model";
import { CLIP_NAMES, getClip, type ClipName, type PlayerAction } from "./animation";
import { shoulderPose } from "./athlete-posture";
import { refineFootballAction } from "./football-action";
import { placeScaledInstancePart } from "./instance-transform";
import { armAlbedo, skinAlbedo } from "./player-morphology";

it.each([false, true])(
  "backs the proximal sleeve and leaves the cuff open (compact=%s)",
  (compact) => {
    const geometries = createLowPlayerGeometries(compact);
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    try {
      const sleeve = new THREE.Mesh(geometries["sleeves"]!, material);
      const ray = new THREE.Raycaster(
        new THREE.Vector3(0.05, 1, 0.02),
        new THREE.Vector3(0, -1, 0),
      );
      const intersections = ray.intersectObject(sleeve);
      expect(intersections).toHaveLength(1);
      expect(intersections[0]!.point.y).toBeCloseTo(0.42);
    } finally {
      material.dispose();
      for (const geometry of Object.values(geometries)) geometry.dispose();
    }
  },
);

/** The sleeve and the shirt of a distant athlete in chest space, one arm posed as
 * `LowPlayers` poses it. */
function posedShoulder(geometries: Record<string, THREE.BufferGeometry>, id: string) {
  const p = proportionsFor(lookFor(id, "MF", false));
  const shape = lowDetailBodyFor(p);
  const torso = geometries["torso"]!;
  const worn = new THREE.Matrix4().compose(
    new THREE.Vector3(0, shape.torsoCenterY - p.hipY - p.hipH * 0.5 - p.spineLen, 0),
    new THREE.Quaternion(),
    new THREE.Vector3(shape.torsoWidth, shape.torsoHeight, shape.torsoDepth),
  );
  const points = Array.from({ length: torso.getAttribute("position").count }, (_, i) =>
    new THREE.Vector3().fromBufferAttribute(torso.getAttribute("position"), i).applyMatrix4(worn),
  );
  const index = torso.getIndex()!;
  const shirt: THREE.Triangle[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const corners = [0, 1, 2].map((k) => points[index.getX(i + k)]!);
    // Only the cloth round this shoulder can meet the sleeve.
    if (corners.some((c) => c.x > 0.04) && corners.some((c) => c.y > 0.02))
      shirt.push(new THREE.Triangle(corners[0], corners[1], corners[2]));
  }
  const cap = geometries["sleeves"]!.getAttribute("position");
  const sleeve = (pitch: number, roll: number) => {
    const pose = shoulderPose(pitch, roll);
    const joint = (x: number, y: number, rx: number, ry: number, rz: number) =>
      new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, 0);
    const matrix = joint(p.shoulderW * 0.12, p.chestLen * 0.84, pose.clavPitch, 0, pose.clavRoll)
      .multiply(joint(p.shoulderW * 0.4, 0, pose.armPitch, pose.armYaw, pose.armRoll))
      .multiply(
        new THREE.Matrix4().compose(
          new THREE.Vector3(0, -p.upperArm * 0.21, 0),
          new THREE.Quaternion(),
          new THREE.Vector3(p.armR * 2.66, p.upperArm * 0.635, p.armR * 2.66),
        ),
      );
    return Array.from({ length: cap.count }, (_, i) =>
      new THREE.Vector3().fromBufferAttribute(cap, i).applyMatrix4(matrix),
    );
  };
  return { shirt, sleeve, joint: p.shoulderW * 0.52 };
}

it.each(["compact", "standard", "ultra"] as const)(
  "never lifts the resting sleeve above the shoulder line of the shirt (%s)",
  (detail) => {
    const geometries = createLowPlayerGeometries(detail);
    try {
      for (const id of [0, 3, 7]) {
        const { shirt, sleeve, joint } = posedShoulder(geometries, `lod-shoulder-${id}`);
        // The outline from the front: the highest cloth over each step outwards.
        const line = (x: number) => {
          let top = -Infinity;
          for (const { a, b, c } of shirt)
            for (const [from, to] of [
              [a, b],
              [b, c],
              [c, a],
            ] as const)
              if (from.x <= x && to.x >= x && to.x > from.x)
                top = Math.max(top, from.y + ((to.y - from.y) * (x - from.x)) / (to.x - from.x));
          return top;
        };
        for (const point of sleeve(0, 0)) {
          // Outside the joint there is only sleeve, and it falls away as an arm does.
          if (point.x > joint) continue;
          expect(point.y - line(point.x), `${id} ${point.x}`).toBeLessThan(0.008);
        }
      }
    } finally {
      for (const geometry of Object.values(geometries)) geometry.dispose();
    }
  },
);

it.each([0, 3, 7])(
  "keeps the sleeve on the shoulder in every clip that raises an arm (%s)",
  (id) => {
    const geometries = createLowPlayerGeometries("ultra");
    try {
      const { shirt, sleeve } = posedShoulder(geometries, `lod-shoulder-${id}`);
      const near = new THREE.Vector3();
      const facing = new THREE.Vector3();
      /** Metres of air between the two garments; zero once they touch. */
      const gap = (pitch: number, roll: number) => {
        let least = Infinity;
        for (const point of sleeve(pitch, roll)) {
          let distance = Infinity;
          let buried = false;
          for (const cloth of shirt) {
            cloth.closestPointToPoint(point, near);
            const away = near.distanceTo(point);
            if (away >= distance) continue;
            distance = away;
            buried = cloth.getNormal(facing).dot(near.sub(point)) > 0;
          }
          if (buried) return 0;
          least = Math.min(least, distance);
        }
        return least;
      };
      const loose = new Map<string, number>();
      for (const name of CLIP_NAMES)
        for (let t = 0; t < 1; t += 0.1) {
          const pose = getClip(name)({
            t: t * 2,
            u: t,
            speed: 6,
            stride: t * Math.PI * 2,
            seed: 1,
          });
          for (const [pitch, roll] of [
            [pose.armLPitch, pose.armLRoll],
            [pose.armRPitch, -pose.armRRoll],
          ] as const) {
            const air = roll > 0.75 ? gap(pitch, roll) : 0;
            if (air > 0.001) loose.set(name, Math.max(loose.get(name) ?? 0, air));
          }
        }
      // The former cap floated off the shirt in fifty clips, by up to 22 mm.
      expect(Math.max(0, ...loose.values())).toBeLessThan(0.01);
      expect(loose.size, [...loose.keys()].join()).toBeLessThanOrEqual(5);
    } finally {
      for (const geometry of Object.values(geometries)) geometry.dispose();
    }
  },
);

it("keeps distant torso shoulder contour tucked below the collar band and clear of sleeves", () => {
  const geometries = createLowPlayerGeometries(false);
  try {
    const torso = geometries["torso"]!;
    const sleeves = geometries["sleeves"]!;
    const torsoPos = torso.getAttribute("position");
    const torsoUv = torso.getAttribute("uv");
    torso.computeBoundingBox();
    sleeves.computeBoundingBox();
    // Lateral shoulder vertices around y = 0.38 in normalized torso coordinates
    // must keep UV.y strictly below the collar smoothstep (0.945..0.985) so
    // distant players never show white triangular patches on their shoulders.
    let shoulderSamples = 0;
    for (let i = 0; i < torsoPos.count; i++) {
      const y = torsoPos.getY(i);
      if (y >= 0.35 && y <= 0.41 && Math.abs(torsoPos.getX(i)) > 0.25) {
        shoulderSamples++;
        expect(torsoUv.getY(i)).toBeLessThan(0.94);
      }
    }
    expect(shoulderSamples).toBeGreaterThan(0);

    // Compare posed lateral torso reach vs outer sleeve cap envelope in chest space.
    for (const id of [0, 3, 7]) {
      const p = proportionsFor(lookFor(`lod-shoulder-${id}`, "MF", false));
      const shape = lowDetailBodyFor(p);
      const maxTorsoLateralShoulderX = Math.max(
        ...Array.from({ length: torsoPos.count }, (_, i) => {
          const y = torsoPos.getY(i);
          return y >= 0.35 && y <= 0.41 ? Math.abs(torsoPos.getX(i)) * shape.torsoWidth : 0;
        }),
      );
      const sleeveOuterX = p.shoulderW * 0.52 + sleeves.boundingBox!.max.x * p.armR * 2.44;
      expect(maxTorsoLateralShoulderX).toBeLessThan(sleeveOuterX);
    }
  } finally {
    for (const geometry of Object.values(geometries)) geometry.dispose();
  }
});

// Evaluate the actual native instanced morph texture and instance matrices.
// This tests the low-LOD geometry/upload contract, not React or GPU playback.
function posedSurface(mesh: THREE.InstancedMesh, instance: number) {
  const proxy = new THREE.Mesh(mesh.geometry),
    matrix = new THREE.Matrix4();
  if (mesh.morphTexture) mesh.getMorphAt(instance, proxy);
  mesh.getMatrixAt(instance, matrix);
  const position = mesh.geometry.getAttribute("position"),
    points = new Float32Array(position.count * 3);
  const point = new THREE.Vector3();
  for (let vertex = 0; vertex < position.count; vertex++) {
    proxy.getVertexPosition(vertex, point).applyMatrix4(matrix);
    points.set(point.toArray(), vertex * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(points, 3));
  geometry.setIndex(mesh.geometry.index!.clone());
  geometry.computeBoundingSphere();
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  (proxy.material as THREE.Material).dispose();
  return {
    mesh: new THREE.Mesh(geometry, material),
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

it.each([false, true])("covers the thigh from all angles (compact=%s)", (compact) => {
  const geometries = createLowPlayerGeometries(compact);
  const material = new THREE.MeshBasicMaterial();
  const shorts = new THREE.InstancedMesh(geometries["hips"]!, material, 1);
  const thighs = new THREE.InstancedMesh(geometries["thighs"]!, material, 1);
  const p = proportionsFor(lookFor("standing-shorts-coverage", "MF"));
  const matrix = new THREE.Matrix4();
  const origin = new THREE.Matrix4();
  placeScaledInstancePart(matrix, origin, 0, 0, 0, p.hipW, p.hipH, p.chestD / 0.47);
  shorts.setMatrixAt(0, matrix);
  const cloth = posedSurface(shorts, 0);
  let samples = 0;
  try {
    for (const side of [1, -1]) {
      const thighX = side * p.hipW * 0.36;
      const thighY = -p.hipH * 0.4;
      placeScaledInstancePart(
        matrix,
        origin,
        thighX,
        thighY - p.thigh * 0.5,
        0,
        p.legR * 2,
        p.thigh,
        p.legR * 2,
      );
      thighs.setMatrixAt(0, matrix);
      const skin = posedSurface(thighs, 0);
      try {
        for (let angle = 0; angle < 360; angle += 30) {
          const yaw = THREE.MathUtils.degToRad(angle);
          const depth = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
          const across = new THREE.Vector3(depth.z, 0, -depth.x);
          const ray = new THREE.Raycaster(new THREE.Vector3(), depth.clone().negate());
          for (let fraction = 0.18; fraction <= 0.45; fraction += 0.03) {
            for (const offset of [-0.65, -0.3, 0, 0.3, 0.65]) {
              // From outside the far leg of the garment, not from within it.
              ray.ray.origin
                .set(thighX, thighY - fraction * p.thigh, 0)
                .addScaledVector(across, offset * p.legR)
                .addScaledVector(depth, 0.5);
              const thigh = ray.intersectObject(skin.mesh)[0];
              if (!thigh) continue;
              samples++;
              const garment = ray.intersectObject(cloth.mesh)[0];
              expect(
                garment?.distance ?? Infinity,
                `${side}/${angle}/${fraction.toFixed(2)}/${offset}`,
              ).toBeLessThan(thigh.distance);
            }
          }
        }
      } finally {
        skin.dispose();
      }
    }
    expect(samples).toBeGreaterThan(40 * 12);
  } finally {
    cloth.dispose();
    shorts.dispose();
    thighs.dispose();
    material.dispose();
    for (const geometry of Object.values(geometries)) geometry.dispose();
  }
});

it.each([false, true])(
  "keeps real instanced thigh skin through both moving cuffs (compact=%s)",
  (compact) => {
    const geometries = createLowPlayerGeometries(compact),
      material = new THREE.MeshBasicMaterial();
    const shorts = new THREE.InstancedMesh(geometries["hips"]!, material, 12),
      thighs = new THREE.InstancedMesh(geometries["thighs"]!, material, 24);
    const animator = new LowShortsAnimator(shorts.geometry),
      matrix = new THREE.Matrix4();
    try {
      for (let identity = 0; identity < 12; identity++) {
        const look = lookWithPhysique(
            lookFor(`low-garment-${identity}`, ["MF", "DF", "FW", "GK"][identity % 4]!, true),
            {
              height: [155, 183, 210][identity % 3],
              weight: [48, 76, 120][identity % 3],
            },
          ),
          p = proportionsFor(look);
        for (const clip of ["run", "pass", "slide", "crossed"])
          for (const phase of [0.2, 0.5, 0.85]) {
            const pose = getClip((clip === "crossed" ? "idle" : clip) as ClipName)({
              t: phase * 1.4,
              u: phase,
              speed: 4,
              stride: phase * Math.PI * 2,
              seed: look.seed,
            });
            if (clip === "pass" || clip === "slide")
              refineFootballAction(pose, clip as PlayerAction, phase, p, "right");
            if (clip === "crossed")
              Object.assign(pose, {
                legLPitch: -0.8,
                legRPitch: 0.15,
                legLRoll: -0.35,
                legRRoll: 0.35,
                hipYaw: 0.1,
              });
            const hips = new THREE.Matrix4().compose(
              new THREE.Vector3(0, p.hipY + pose.hipY, 0),
              new THREE.Quaternion().setFromEuler(
                new THREE.Euler(pose.hipPitch, pose.hipYaw, pose.hipRoll),
              ),
              new THREE.Vector3(1, 1, 1),
            );
            placeScaledInstancePart(matrix, hips, 0, 0, 0, p.hipW, p.hipH, p.chestD / 0.47);
            shorts.setMatrixAt(identity, matrix);
            animator.update(shorts, identity, pose, p.hipW, p.hipH, p.chestD / 0.47);
            const cloth = posedSurface(shorts, identity);
            try {
              for (const [slot, side] of (["L", "R"] as const).entries()) {
                const femur = hips
                  .clone()
                  .multiply(
                    new THREE.Matrix4().compose(
                      new THREE.Vector3((slot === 0 ? 1 : -1) * p.hipW * 0.36, -p.hipH * 0.4, 0),
                      new THREE.Quaternion().setFromEuler(
                        new THREE.Euler(pose[`leg${side}Pitch`], 0, pose[`leg${side}Roll`]),
                      ),
                      new THREE.Vector3(1, 1, 1),
                    ),
                  );
                placeScaledInstancePart(
                  matrix,
                  femur,
                  0,
                  -p.thigh * 0.5,
                  0,
                  p.legR * 2,
                  p.thigh,
                  p.legR * 2,
                );
                thighs.setMatrixAt(identity * 2 + slot, matrix);
                const skin = posedSurface(thighs, identity * 2 + slot);
                try {
                  const origin = new THREE.Vector3(0, -p.thigh * 0.52, p.legR * 1.3).applyMatrix4(
                      femur,
                    ),
                    direction = new THREE.Vector3(0, 1, -0.1).transformDirection(femur);
                  const ray = new THREE.Raycaster(origin, direction, 0, p.thigh * 1.2),
                    context = `${identity}/${clip}/${phase}/${side}`;
                  expect(
                    ray.intersectObject(skin.mesh).length,
                    `${context}: bare cuff`,
                  ).toBeGreaterThan(0);
                  // Both surfaces are posed independently before this combined ray.
                  expect(
                    ray.intersectObjects([skin.mesh, cloth.mesh]).length,
                    `${context}: dressed cuff`,
                  ).toBeGreaterThan(0);
                  const bind = shorts.geometry.getAttribute("position"),
                    owners = shorts.geometry.getAttribute("openingLeg"),
                    inverse = femur.clone().invert();
                  const hemY = Math.min(
                    ...Array.from({ length: bind.count }, (_, i) => bind.getY(i)),
                  );
                  let coupled = 0;
                  for (let vertex = 0; vertex < bind.count; vertex++) {
                    if (
                      owners.getX(vertex) !== (slot === 0 ? 1 : -1) ||
                      Math.abs(bind.getY(vertex) - hemY) > 1e-6
                    )
                      continue;
                    const hem = new THREE.Vector3().fromBufferAttribute(
                        cloth.mesh.geometry.getAttribute("position"),
                        vertex,
                      ),
                      local = hem.clone().applyMatrix4(inverse);
                    // Sample the front/outer opening, where its own thigh is the visible backing.
                    if (local.z < 0.01 || local.x * (slot === 0 ? 1 : -1) < -p.legR * 0.65)
                      continue;
                    const axis = new THREE.Vector3(0, local.y, 0).applyMatrix4(femur),
                      distance = hem.distanceTo(axis);
                    ray.set(axis, hem.clone().sub(axis).normalize());
                    ray.far = Infinity;
                    const hit = ray.intersectObject(skin.mesh)[0];
                    expect(hit, `${context}: skin backing at moving hem`).toBeDefined();
                    expect(
                      distance - hit!.distance,
                      `${context}: skin outside cuff`,
                    ).toBeGreaterThanOrEqual(-0.0005);
                    coupled++;
                  }
                  expect(coupled, `${context}: coupled native instance samples`).toBeGreaterThan(0);
                } finally {
                  skin.dispose();
                }
              }
            } finally {
              cloth.dispose();
            }
          }
      }
    } finally {
      animator.dispose();
      shorts.dispose();
      thighs.dispose();
      material.dispose();
      Object.values(geometries).forEach((g) => g.dispose());
    }
  },
);

it.each(["compact", "standard", "ultra"] as const)(
  "keeps the bare arm inside the short sleeve all the way to the shoulder (%s)",
  (detail) => {
    const geometries = createLowPlayerGeometries(detail);
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    try {
      // The proportions `LowPlayers` gives each batch, for a unit arm radius.
      const upperArm = 5.2;
      const arm = new THREE.Mesh(geometries["arms"]!, material);
      arm.position.y = -upperArm * 0.5;
      arm.scale.set(2, upperArm, 2);
      const sleeve = new THREE.Mesh(geometries["sleeves"]!, material);
      sleeve.position.y = -upperArm * 0.21;
      sleeve.scale.set(2.66, upperArm * 0.635, 2.66);
      arm.updateMatrixWorld();
      sleeve.updateMatrixWorld();
      const reach = (mesh: THREE.Mesh, height: number, angle: number) => {
        const direction = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
        const ray = new THREE.Raycaster(new THREE.Vector3(0, height, 0), direction);
        return ray.intersectObject(mesh).at(-1)?.distance ?? 0;
      };
      for (let u = 0.01; u <= 0.46; u += 0.05)
        for (let angle = 0; angle < Math.PI * 2; angle += 0.37)
          expect(
            reach(sleeve, -upperArm * u, angle) - reach(arm, -upperArm * u, angle),
            `${u} ${angle}`,
          ).toBeGreaterThan(0.02);
    } finally {
      material.dispose();
      for (const geometry of Object.values(geometries)) geometry.dispose();
    }
  },
);

it("dresses the distant arm like the detailed one", () => {
  const bare = { sleeves: "short", undershirt: false, undershirtColor: "#141414", skin: "#8d5a3a" };
  expect(armAlbedo(bare, "#0a6b3d")).toBe(skinAlbedo("#8d5a3a"));
  expect(armAlbedo({ ...bare, undershirt: true }, "#0a6b3d")).toBe("#141414");
  expect(armAlbedo({ ...bare, sleeves: "long", undershirt: true }, "#0a6b3d")).toBe("#0a6b3d");
});

it("covers the waistband with the loose shirt from every side", () => {
  const geometries = createLowPlayerGeometries("ultra");
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const still = (name: string) => {
    const geometry = geometries[name]!.clone();
    geometry.morphAttributes = {};
    return new THREE.Mesh(geometry, material);
  };
  for (const id of ["a", "b", "c", "d"]) {
    const p = proportionsFor(lookFor(id, "MF"));
    const shape = lowDetailBodyFor(p);
    const shirt = still("torso");
    shirt.position.y = shape.torsoCenterY;
    shirt.scale.set(shape.torsoWidth, shape.torsoHeight, shape.torsoDepth);
    const shorts = still("hips");
    shorts.position.y = p.hipY;
    shorts.scale.set(p.hipW, p.hipH, p.chestD / 0.47);
    shirt.updateMatrixWorld();
    shorts.updateMatrixWorld();
    const hem = shape.torsoCenterY - 0.635 * shape.torsoHeight;
    for (let y = hem + 0.012; y < hem + 0.09; y += 0.015)
      for (let angle = 0; angle < Math.PI * 2; angle += 0.3) {
        const ray = new THREE.Raycaster(
          new THREE.Vector3(0, y, 0),
          new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)),
        );
        const reach = (mesh: THREE.Mesh) => ray.intersectObject(mesh).at(-1)?.distance ?? 0;
        expect(reach(shirt) - reach(shorts), `${id} ${y - hem} ${angle}`).toBeGreaterThan(0);
      }
  }
  material.dispose();
  for (const geometry of Object.values(geometries)) geometry.dispose();
});
