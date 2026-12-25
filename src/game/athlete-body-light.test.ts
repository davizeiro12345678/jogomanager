import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { AthleteSkeleton, BODY_LIGHT_GLSL } from "./athlete-body-light";
import { BODY_CAPSULES, bodyJoints, castBody, writeCapsule } from "./athlete-capsules";
import { lookFor, proportionsFor } from "./player-model";

const p = proportionsFor(lookFor("7", "MF", false));
const TAIL = BODY_CAPSULES * 8;

/** A plain chain of bones with every joint the light asks for. */
function posed(count: number) {
  const names = ["hips", "chest", "neck"].concat(
    ["L", "R"].flatMap((side) => ["arm", "fore", "leg", "knee", "ankle"].map((n) => n + side)),
  );
  const bones = Array.from({ length: count }, (_, i) => {
    const bone = new THREE.Bone();
    bone.name = names[i] ?? `extra${i}`;
    bone.position.set(i * 0.1, 2 - i * 0.05, i * -0.07);
    bone.rotation.set(i * 0.2, i * 0.1, 0);
    bone.updateMatrixWorld();
    return bone;
  });
  const joints = bodyJoints(Object.fromEntries(bones.map((bone) => [bone.name, bone])));
  const inverses = bones.map((bone) => bone.matrixWorld.clone().invert());
  return { bones, joints, inverses };
}

describe("a body that shades itself", () => {
  it.each([13, 39, 58, 64])("keeps every one of %i bones and adds the capsules after them", (n) => {
    const { bones, joints, inverses } = posed(n);
    const skeleton = new AthleteSkeleton(bones, inverses, joints, p);
    const plain = new THREE.Skeleton(bones, inverses);
    skeleton.update();
    plain.update();
    const texels = skeleton.boneMatrices!;
    const { width, height, image } = skeleton.boneTexture!;
    expect(image.data).toBe(texels);
    expect(texels.length).toBe(width * height * 4);
    // Four texels of a bone never break over two rows.
    expect(width % 4).toBe(0);
    expect(texels.length - TAIL).toBeGreaterThanOrEqual(n * 16);
    // The whole texture is uploaded every frame: less than one row goes unused.
    expect(texels.length - TAIL - n * 16).toBeLessThan(width * 4);
    expect([...texels.slice(0, n * 16)]).toEqual([...plain.boneMatrices!]);
    const expected = new Float32Array(TAIL);
    let at = 0;
    castBody(
      {
        capsule: (...segment) => {
          writeCapsule(expected, at, segment);
          at += 8;
        },
      },
      joints,
      p,
    );
    expect(at).toBe(TAIL);
    expect([...texels.slice(-TAIL)]).toEqual([...expected]);
    // A strict-mode effect disposes a rig and keeps drawing it: three then asks
    // for the texture again, and it has to come back with room for the capsules.
    const before = [...skeleton.boneMatrices!];
    skeleton.dispose();
    expect(skeleton.boneTexture).toBeNull();
    skeleton.computeBoneTexture();
    expect([...skeleton.boneMatrices!]).toEqual(before);
    skeleton.update();
    expect(skeleton.boneTexture!.image.data).toBe(skeleton.boneMatrices);
    expect([...skeleton.boneMatrices!]).toEqual(before);
    skeleton.dispose();
  });

  it("reads the capsules from where the skeleton writes them", () => {
    expect(BODY_LIGHT_GLSL).toContain(`first = size.x * size.y - ${BODY_CAPSULES * 2};`);
  });

  it("closes the neck with the head, so its own skull never shades a jaw", () => {
    const { joints } = posed(13);
    const head: number[][] = [];
    castBody({ capsule: (_, y0, r0, __, y1, r1) => void head.push([y0, r0, y1, r1]) }, joints, p);
    const [y0, r0, y1, r1] = head[2]!;
    expect(y0! - r0!).toBeLessThan(p.neckLen);
    expect(y1!).toBeGreaterThan(y0!);
    expect(r0! / r1!).toBeGreaterThan(0.8);
  });
});
