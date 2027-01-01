import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { lookFor, proportionsFor } from "@/game/player-model";
import { matchLighting } from "@/game/match-lighting";
import type { SideDraw } from "@/game/composed-output";
import { castOnPitch, castRigOnPitch, OVER_SHADOWS } from "./pitch-casters";
import { PitchShadows } from "./pitch-shadows";

const light = { time: "dia", weather: "seco" } as const;
const p = proportionsFor(lookFor("7", "MF", false));

/** The capsules live in the first two columns of each instance matrix. */
function maskOf(shadows: PitchShadows) {
  return (shadows as unknown as { mask: THREE.InstancedMesh }).mask;
}

function skeleton(at: THREE.Vector3) {
  const bones: Record<string, THREE.Object3D> = {};
  const add = (name: string, y: number) => {
    const bone = new THREE.Object3D();
    bone.position.copy(at).setY(y);
    bone.updateMatrixWorld();
    bones[name] = bone;
  };
  add("hips", p.hipY);
  add("chest", p.hipY + p.spineLen);
  add("neck", p.hipY + p.spineLen + p.chestLen);
  for (const side of ["L", "R"]) {
    add(`arm${side}`, 1.4);
    add(`fore${side}`, 1.1);
    add(`leg${side}`, 0.9);
    add(`knee${side}`, 0.5);
    add(`ankle${side}`, 0.1);
  }
  return bones;
}

function draw(shadows: PitchShadows, scene: THREE.Scene, alphas: number[] = []) {
  const targets: unknown[] = [];
  const renderer = {
    domElement: { width: 1280, height: 720 },
    getRenderTarget: () => null,
    setRenderTarget: (target: unknown) => targets.push(target),
    getClearAlpha: () => 0.7,
    setClearAlpha: (alpha: number) => alphas.push(alpha),
    clear: () => {},
    render: () => {},
  } as unknown as THREE.WebGLRenderer;
  shadows.onBeforeRender(renderer, scene, new THREE.PerspectiveCamera());
  return targets;
}

describe("pitch silhouettes", () => {
  it("draws every athlete as capsules on the joints of its own skeleton", () => {
    const shadows = new PitchShadows(light, 0.5);
    const scene = new THREE.Scene();
    const release = castRigOnPitch(scene, skeleton(new THREE.Vector3(12, 0, -8)), p);
    draw(shadows, scene);
    const mask = maskOf(shadows);
    expect(mask.count).toBe(13);
    for (let i = 0; i < mask.count; i++) {
      const [ax, , az, ar, bx, , bz, br] = mask.instanceMatrix.array.slice(i * 16, i * 16 + 8);
      for (const x of [ax!, bx!]) expect(Math.abs(x - 12)).toBeLessThan(0.3);
      for (const z of [az!, bz!]) expect(Math.abs(z + 8)).toBeLessThan(0.3);
      for (const radius of [ar!, br!]) expect(radius).toBeGreaterThan(0.01);
    }
    release();
    draw(shadows, scene);
    expect(maskOf(shadows).count).toBe(0);
    shadows.dispose();
  });

  it("skips a rig that is still hidden and never repeats a caster in a second view", () => {
    const shadows = new PitchShadows(light, 0.5);
    const scene = new THREE.Scene();
    let standing = false;
    castRigOnPitch(scene, skeleton(new THREE.Vector3()), p, () => standing);
    castOnPitch(scene, (out) => {
      const ball = new THREE.Matrix4().makeTranslation(3, 2, 1);
      out.capsule(ball, 0, 0.12, ball, 0, 0.12);
    });
    draw(shadows, scene);
    expect(maskOf(shadows).count).toBe(1);
    standing = true;
    draw(shadows, scene);
    draw(shadows, scene);
    expect(maskOf(shadows).count).toBe(14);
    shadows.dispose();
  });

  it("keeps the darkest value, with one lamp by day and four at night", () => {
    for (const [time, lamps] of [
      ["dia", 1],
      ["entardecer", 1],
      ["noite", 4],
    ] as const) {
      const shadows = new PitchShadows({ ...light, time }, 0.5);
      const { material, geometry } = maskOf(shadows);
      expect((material as THREE.Material).blendEquation).toBe(THREE.MaxEquation);
      expect(geometry.drawRange.count).toBe((lamps + 1) * 6);
      shadows.dispose();
    }
  });

  it("hands its hidden drawing over to be prepared with the match", () => {
    const shadows = new PitchShadows(light, 0.5);
    const [side] = shadows.userData["sideDraws"] as SideDraw[];
    expect(side!.object).toBe(maskOf(shadows));
    const targets = draw(shadows, new THREE.Scene());
    expect(side!.target).toBe(targets[0]);
    shadows.dispose();
  });

  it("restores the output it interrupted", () => {
    const shadows = new PitchShadows(light, 0.5);
    const alphas: number[] = [];
    const targets = draw(shadows, new THREE.Scene(), alphas);
    expect(alphas).toEqual([0, 0.7]);
    expect(targets).toHaveLength(2);
    expect((targets[0] as THREE.WebGLRenderTarget).width).toBe(640);
    expect(targets[1]).toBeNull();
    shadows.dispose();
  });

  it("covers the shadow of a head from an athlete just out of frame", () => {
    for (const time of ["dia", "entardecer"] as const) {
      const shadows = new PitchShadows({ ...light, time }, 0.5);
      const [x, y, z] = matchLighting(time, "seco", false).keyPosition;
      const head = new THREE.Vector3((-x / y) * 1.9, 0, (-z / y) * 1.9);
      expect(shadows.bounds.containsPoint(head)).toBe(true);
      expect(shadows.bounds.containsPoint(new THREE.Vector3())).toBe(true);
      shadows.dispose();
    }
  });

  it("lies on the leaves and is drawn before whoever stands in them", () => {
    const shadows = new PitchShadows(light, 0.5);
    // An opaque object with its own blending: three draws those before every
    // transparent one, in the order asked for, so a boot is never cut in two.
    expect(shadows.material.transparent).toBe(false);
    expect(shadows.material.blending).toBe(THREE.CustomBlending);
    expect(shadows.material.depthWrite).toBe(false);
    expect(shadows.renderOrder).toBeGreaterThan(0);
    expect(shadows.renderOrder).toBeLessThan(OVER_SHADOWS);
    expect(shadows.position.y).toBeGreaterThanOrEqual(0.045);
    shadows.dispose();
  });

  it("ignores casters past its capacity instead of writing out of bounds", () => {
    const shadows = new PitchShadows(light, 0.5);
    const joint = new THREE.Matrix4();
    for (let i = 0; i < 400; i++) shadows.capsule(joint, 0, 0.1, joint, 1, 0.1);
    expect(shadows.used).toBe(332);
    shadows.dispose();
  });

  it("has room for both teams, the officials, the ball and the two goals", () => {
    const shadows = new PitchShadows(light, 0.5);
    const scene = new THREE.Scene();
    for (let i = 0; i < 25; i++) castRigOnPitch(scene, skeleton(new THREE.Vector3(i, 0, 0)), p);
    const at = (x: number) => new THREE.Matrix4().makeTranslation(x, 0, 0);
    castOnPitch(scene, (out) => out.capsule(at(30), 0, 0.12, at(30), 0, 0.12));
    for (const side of [-1, 1])
      castOnPitch(scene, (out) => {
        const goal = at(side * 52.5);
        for (const z of [-3.66, 3.66]) out.capsule(goal, 0, 0.06, goal, 2.44, 0.06, 0, 0, z, z);
        out.capsule(goal, 2.44, 0.06, goal, 2.44, 0.06, 0, 0, -3.66, 3.66);
      });
    draw(shadows, scene);
    const mask = maskOf(shadows);
    expect(mask.count).toBe(332);
    // The bar of the second goal came last and was not dropped.
    const [x, y, z, , , , end] = mask.instanceMatrix.array.slice(331 * 16);
    [x, y, z, end].forEach((value, i) => expect(value).toBeCloseTo([52.5, 2.44, -3.66, 3.66][i]!));
    shadows.dispose();
  });
});

/** Every source file that comes along with `entry`, by static imports alone. */
function startup(entry: string): string[] {
  const found = [entry];
  for (const file of found) {
    const source = readFileSync(file, "utf8");
    const imports = /^(?:import|export)\s+(?!type\b)(?:[^;"']*?\sfrom\s+)?["']([^"']+)["']/gm;
    for (const [, name] of source.matchAll(imports)) {
      const target = name!.startsWith("@/")
        ? `src/${name!.slice(2)}`
        : path.posix.join(path.posix.dirname(file), name!);
      const local = [`${target}.ts`, `${target}.tsx`].find((candidate) => existsSync(candidate));
      if (local && !found.includes(local)) found.push(local);
    }
  }
  return found;
}

it("keeps the shadows, and the rules of the pitch, out of a scene that borrows the athletes", () => {
  const scene = startup("src/components/game/CinematicStage3D.tsx");
  // The detailed athlete of the match shares its download with the scene.
  const rig = startup("src/components/game/players/player-rig-meshes.ts");
  expect(scene).toContain("src/game/stand-shade.ts");
  expect(rig).toContain("src/components/game/players/pitch-casters.ts");
  for (const match of ["pitch-shadows", "stand-shade-setup", "sim-rules", "match-lighting"])
    expect([...scene, ...rig].filter((file) => file.includes(`/${match}.`))).toEqual([]);
});
