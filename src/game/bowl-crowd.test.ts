import * as THREE from "three";
import { Frustum, Matrix4, PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { bowlCrowdMaterial, createBowlCrowdUniforms, printCrowdKit } from "./bowl-crowd-material";
import { bowlAttendance, crowdWardrobe } from "./bowl-attendance";
import { BowlNearSeats } from "./bowl-near-seats";
import { bowlSupporterGeometry, CHAIR_REGION, SUPPORTER_ORIGIN } from "./bowl-supporter-geometry";
import { bowlHeightAt, bowlLayout, bowlSeats } from "./stadium-bowl-layout";
import { stadiumChairGeometry } from "./stadium-seat-geometry";

const seats = bowlSeats(bowlLayout(11));
const attendance = (share: number) => bowlAttendance(seats, "#c8102e", "#0a6b3d", share);

describe("seated crowd", () => {
  it("keeps the far person light and the close one detailed", () => {
    const far = bowlSupporterGeometry("far");
    const near = bowlSupporterGeometry("near");
    // 16k seats use the far model: each extra triangle costs 16k.
    expect(far.index!.count / 3).toBeLessThanOrEqual(100);
    expect(near.index!.count / 3).toBeGreaterThan(400);
    for (const model of [far, near]) {
      const region = model.getAttribute("crowdRegion").array;
      const vertices = model.getAttribute("position").count;
      for (const name of ["normal", "color", "crowdLimb"])
        expect(model.getAttribute(name).count).toBe(vertices);
      expect(new Set(region).has(CHAIR_REGION)).toBe(true);
      // Two faces that share vertices cancel their normals and turn black.
      const normal = model.getAttribute("normal");
      for (const i of new Set(model.index!.array))
        expect(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))).toBeCloseTo(1, 3);
      const essential = model.userData["essentialIndices"] as number;
      expect(essential % 3).toBe(0);
      expect(essential).toBeLessThan(model.index!.count);
      // Pressure drops limbs only: chair, shirt and head come first.
      const limbs = model.getAttribute("crowdLimb");
      for (let i = 0; i < essential; i++) expect(limbs.getY(model.index!.getX(i))).toBe(0);
    }
  });

  it("shows the back of a far chair, whose material draws one side", () => {
    const material = bowlCrowdMaterial(createBowlCrowdUniforms(), false);
    expect(material.side).toBe(THREE.FrontSide);
    material.dispose();
    const chair = stadiumChairGeometry("far");
    const position = chair.getAttribute("position");
    const index = chair.index!;
    const at = (i: number) => new THREE.Vector3().fromBufferAttribute(position, index.getX(i));
    let [front, back] = [0, 0];
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
      if (Math.min(a.y, b.y, c.y) < 0.4) continue;
      const area = b.sub(a).cross(c.sub(a));
      if (area.z > 0) front += area.z;
      else back -= area.z;
    }
    expect(back).toBeGreaterThan(0.1);
    expect(back).toBeCloseTo(front, 1);
  });

  it("seats every chair once, in culled blocks, the same way every time", () => {
    const blocks = attendance(0.9);
    expect(blocks.reduce((total, block) => total + block.count, 0)).toBe(seats.count);
    expect(blocks.length).toBeLessThanOrEqual(10);
    let taken = 0;
    for (const block of blocks) {
      for (let seat = 0; seat < block.count; seat++) {
        if (block.skins[seat * 3]! >= 0) taken++;
        const m = block.matrices;
        const gap = Math.hypot(
          m[seat * 16 + 12]! - block.sphere.center.x,
          m[seat * 16 + 13]! - block.sphere.center.y,
          m[seat * 16 + 14]! - block.sphere.center.z,
        );
        if (gap > block.sphere.radius) throw new Error("a seat leaves its culling sphere");
      }
    }
    expect(taken / seats.count).toBeGreaterThan(0.87);
    expect(taken / seats.count).toBeLessThan(0.93);
    expect(attendance(0.9).map((block) => block.shirts)).toEqual(
      blocks.map((block) => block.shirts),
    );
    expect(attendance(0).every((block) => block.skins.every((v, i) => i % 3 > 0 || v < 0))).toBe(
      true,
    );
  });

  it("gives the close mesh exactly the seats inside its radius", () => {
    const blocks = attendance(1);
    const picker = new BowlNearSeats(640).select(blocks, 0, 3, 34, 46);
    expect(picker.count).toBeGreaterThan(300);
    expect(picker.count).toBeLessThanOrEqual(640);
    const inside = blocks.reduce((total, { matrices: m, count }) => {
      for (let seat = 0; seat < count; seat++) {
        const o = seat * 16 + 12;
        if (Math.hypot(m[o]!, m[o + 1]! - 3, m[o + 2]! - 34) < picker.radius) total++;
      }
      return total;
    }, 0);
    expect(picker.count).toBe(inside);
    expect(picker.select(blocks, 0, 3, 34, 0)).toMatchObject({ count: 0, radius: 0 });
    expect(picker.select(blocks, NaN, 3, 34, 46)).toMatchObject({ count: 0, radius: 0 });
    expect(picker.select(blocks, 0, 400, 0, 46).count).toBe(0);
  });

  it("spends the close mesh only on seats inside the picture", () => {
    const blocks = attendance(1);
    const lens = (x: number, y: number, z: number, towards: [number, number, number]) => {
      const camera = new PerspectiveCamera(40, 16 / 9, 0.1, 400);
      camera.position.set(x, y, z);
      camera.lookAt(...towards);
      camera.updateMatrixWorld();
      const view = new Frustum().setFromProjectionMatrix(
        new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
      const picker = new BowlNearSeats(500).select(blocks, x, y, z, 46, view);
      return {
        view,
        picker,
        drawn: blocks.filter(({ boxes }) => boxes.some((box) => view.intersectsBox(box))),
      };
    };
    // Behind the goal, looking down the pitch: the stand at the lens's back used
    // to take all 500 close seats and to be drawn whole.
    const goal = lens(-58.5, 6.5, 2, [0, 0, 0]);
    const behind = blocks.filter(({ boxes }) => boxes.every((box) => box.max.x < -58.5));
    expect(behind.length).toBeGreaterThan(0);
    expect(goal.drawn.some((block) => behind.includes(block))).toBe(false);
    for (let i = 0; i < goal.picker.count; i++) {
      const { matrices } = blocks[goal.picker.seats[i * 2]!]!;
      expect(matrices[goal.picker.seats[i * 2 + 1]! * 16 + 12]!).toBeGreaterThan(-62);
    }
    // Facing a stand, every visible seat inside the radius is in the list.
    const { picker, view } = lens(10, 3, 12, [10, 6, 45]);
    expect(picker.count).toBeGreaterThan(200);
    let visible = 0;
    for (const { matrices: m, count } of blocks)
      for (let seat = 0; seat < count; seat++) {
        const o = seat * 16 + 12;
        const inside = Math.hypot(m[o]! - 10, m[o + 1]! - 3, m[o + 2]! - 12) < picker.radius;
        const seen = view.planes.every(
          ({ normal: n, constant }) =>
            n.x * m[o]! + n.y * m[o + 1]! + n.z * m[o + 2]! + constant > 0,
        );
        if (inside && seen) visible++;
      }
    expect(picker.count).toBeGreaterThanOrEqual(visible);
  });

  it("reads the mood of a seat before colour, limbs and lift use it", () => {
    const { vertexShader, fragmentShader } = THREE.ShaderLib.basic;
    const material = bowlCrowdMaterial(createBowlCrowdUniforms(), false);
    const shader = {
      uniforms: {},
      vertexShader,
      fragmentShader,
    } as THREE.WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    const main = shader.vertexShader.slice(shader.vertexShader.indexOf("void main()"));
    const feel = main.indexOf("crowdFeel();");
    expect(feel).toBeGreaterThan(0);
    for (const use of ["crowdCheer", "crowdArticulate(", "crowdLift()"])
      expect(main.indexOf(use), use).toBeGreaterThan(feel);
    // The crowd carries its own light: without these two it would be a flat print.
    expect(main).toContain("vCrowdLight.rgb = crowdShine(");
    expect(shader.fragmentShader).toContain("outgoingLight * vCrowdLight.rgb");
    // Rows of every ground: only the two under the balcony stay seated.
    const [, room] = main.match(/headroom = step\(([\d.]+), abs\(standBalcony\.y - seat\.y\)\)/)!;
    for (const rings of [9, 11, 16]) {
      const { rows, lowerRows } = bowlLayout(rings);
      const edge = rows[lowerRows]!.y - 1.25;
      const seated = rows.filter(({ y }) => Math.abs(edge - y - SUPPORTER_ORIGIN) < Number(room));
      expect(seated).toEqual(rows.slice(lowerRows - 2, lowerRows));
    }
    material.dispose();
  });

  it("prints this season's shirt on part of the crowd only", () => {
    let printed = 0;
    let people = 0;
    for (const { chairs, skins, count } of attendance(1))
      for (let seat = 0; seat < count; seat++) {
        if (skins[seat * 3]! < 0) continue;
        people++;
        if (chairs[seat * 3]! < 0) printed++;
      }
    expect(printed / people).toBeGreaterThan(0.2);
    expect(printed / people).toBeLessThan(0.6);
    const kit = { base: "#c8102e", detail: "#ffffff", shorts: "#fff", socks: "#fff" };
    const target = new THREE.Vector4();
    printCrowdKit(target, { ...kit, pattern: "hoops" }, kit.base);
    expect(target.w).toBe(2);
    // A weave nobody can see from the pitch leaves the shirt plain.
    printCrowdKit(target, { ...kit, pattern: "argyle" }, kit.base);
    expect(target.w).toBe(0);
    // A red band on white, on a crowd dressed in red: the white is what shows.
    printCrowdKit(target, { ...kit, base: "#ffffff", detail: kit.base, pattern: "band" }, kit.base);
    expect(target.y).toBeGreaterThan(0.7);
  });

  it("dresses no club in cloth brighter than cotton", () => {
    for (const club of ["#ffffff", "#f7e733", "#c8102e", "#101010"]) {
      const { shirtOf, printed } = crowdWardrobe(club, "#ffffff");
      expect(printed.size).toBe(4);
      for (let seat = 0; seat < 400; seat++) {
        const { r, g, b } = shirtOf(seat, seat % 12, seat % 4, (seat % 97) / 97);
        // The seat adds up to 12% of its own.
        expect(1.12 * (r * 0.2126 + g * 0.7152 + b * 0.0722)).toBeLessThan(0.75);
      }
    }
  });

  it("holds up the letters of the club behind the home goal, and only there", () => {
    const asked: [number, number][] = [];
    const letters = {
      ink: "#ffffff",
      rows: 9,
      at: (along: number, row: number) => {
        asked.push([along, row]);
        return along > 0;
      },
    };
    const blocks = bowlAttendance(seats, "#c8102e", "#0a6b3d", 1, letters);
    expect(asked.length).toBeGreaterThan(300);
    for (const [along, row] of asked) {
      expect(Math.abs(along)).toBeLessThan(19);
      expect(row).toBeLessThan(letters.rows);
    }
    // From the pitch, +z of that stand lies on the reader's right.
    let [left, right] = [0, 0];
    for (const { shirts, matrices: m, count } of blocks)
      for (let seat = 0; seat < count; seat++) {
        const [x, y, z] = [12, 13, 14].map((axis) => m[seat * 16 + axis]!) as [
          number,
          number,
          number,
        ];
        const pale = shirts[seat * 3 + 1]! > 0.5 && shirts[seat * 3 + 2]! > 0.5;
        if (!pale || x < 61 || y > 9 || Math.abs(z) > 18) continue;
        if (z > 0) right++;
        else left++;
      }
    expect(right).toBeGreaterThan(150);
    expect(left).toBeLessThan(right / 10);
  });

  it("puts flags above the balcony, not inside it", () => {
    expect(bowlHeightAt(11, 0)).toBe(2);
    expect(bowlHeightAt(11, 9)).toBeGreaterThan(bowlHeightAt(11, 6) + 2);
  });
});
