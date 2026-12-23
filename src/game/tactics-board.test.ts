import { describe, expect, it } from "vitest";
import { FORMATIONS } from "./formations";
import { FIELD_X, FIELD_Z } from "./sim-rules";
import {
  ballOnPitch,
  blockMetrics,
  boardShape,
  boardView,
  passOptions,
  projectPoint,
  receiverTechnique,
  unprojectPoint,
} from "./tactics-board";

const plan = { mentality: 2, pressing: 1, width: 1 };
const formations = Object.entries(FORMATIONS);

describe("team shape on the board", () => {
  it.each(formations)("keeps every %s player on the pitch and apart", (_name, slots) => {
    for (const phase of ["attack", "defend"] as const)
      for (const x of [-52, -20, 0, 25, 52])
        for (const z of [-33, 0, 33])
          for (const mentality of [0, 4]) {
            const { points, holder } = boardShape(slots, { ...plan, mentality }, { x, z }, phase);
            expect(points).toHaveLength(slots.length);
            for (const point of points) {
              expect(Math.abs(point.x)).toBeLessThanOrEqual(FIELD_X);
              expect(Math.abs(point.z)).toBeLessThanOrEqual(FIELD_Z);
            }
            for (let a = 0; a < points.length; a++)
              for (let b = a + 1; b < points.length; b++)
                expect(
                  Math.hypot(points[a]!.x - points[b]!.x, points[a]!.z - points[b]!.z),
                ).toBeGreaterThan(1.5);
            expect(holder >= 0).toBe(phase === "attack");
            if (holder >= 0) expect(slots[holder]!.pos).not.toBe("GK");
          }
  });

  it("reacts to mentality, pressing and width the way the match does", () => {
    const slots = FORMATIONS["4-3-3"];
    const ball = { x: 0, z: 0 };
    const at = (change: object, phase: "attack" | "defend") =>
      blockMetrics(slots, boardShape(slots, { ...plan, ...change }, ball, phase).points);
    expect(at({ mentality: 4 }, "attack").line).toBeGreaterThan(
      at({ mentality: 0 }, "attack").line,
    );
    expect(at({ pressing: 2 }, "defend").line).toBeGreaterThan(at({ pressing: 0 }, "defend").line);
    expect(at({ width: 2 }, "attack").width).toBeGreaterThan(at({ width: 0 }, "attack").width);
  });

  it("keeps the chosen receiver on the ball and survives a broken position", () => {
    const slots = FORMATIONS["4-4-2"];
    const { points, holder } = boardShape(slots, plan, { x: 10, z: 4 }, "attack", 9);
    expect(holder).toBe(9);
    expect(points[9]!.z).toBeCloseTo(4, 6);
    expect(ballOnPitch({ x: Number.NaN, z: 900 })).toEqual({ x: 0, z: FIELD_Z - 0.5 });
  });

  it("sends both full backs forward, and never past the man on the ball by more than 4 m", () => {
    const slots = FORMATIONS["4-3-3"];
    const backs = slots.flatMap((s, i) => (s.pos === "DF" && Math.abs(s.z) > 0.5 ? [i] : []));
    expect(backs).toHaveLength(2);
    for (const z of [-20, -0.1, 0.1, 20]) {
      const { points, holder } = boardShape(slots, plan, { x: 2, z }, "attack");
      const centre = slots.findIndex((s) => s.pos === "DF" && Math.abs(s.z) <= 0.5);
      for (const index of backs.filter((i) => i !== holder)) {
        expect(points[index]!.x).toBeGreaterThan(points[centre]!.x + 4);
        expect(points[index]!.x).toBeLessThan(points[holder]!.x + 6);
      }
    }
  });

  it("never puts the ball on a slot nobody fills", () => {
    const slots = FORMATIONS["4-3-3"];
    const last = slots.length - 1;
    const filled = slots.map((_, index) => index !== last);
    const spot = slots[last]!;
    const ball = { x: 40, z: spot.z * FIELD_Z };
    expect(boardShape(slots, plan, ball, "attack").holder).toBe(last);
    const { points, holder } = boardShape(slots, plan, ball, "attack", last, filled);
    expect(holder).not.toBe(last);
    const passing = slots.map((_, index) => (filled[index] ? 70 : null));
    expect(passOptions(points, holder, passing, 11).map((o) => o.index)).not.toContain(last);
  });

  it.each(formations)("never offers the %s goalkeeper as a pass", (_name, slots) => {
    const lineup = slots.map(() => ({ passing: 70 }));
    const technique = receiverTechnique(slots, lineup);
    const keeper = slots.findIndex((slot) => slot.pos === "GK");
    let offered = 0;
    for (const x of [-52, -46, -40, 0])
      for (const z of [-24, 0, 24]) {
        const { points, holder } = boardShape(slots, plan, { x, z }, "attack");
        const options = passOptions(points, holder, technique);
        offered += options.length;
        expect(options.map((option) => option.index)).not.toContain(keeper);
      }
    expect(offered).toBeGreaterThan(20);
    expect(receiverTechnique(slots, [])).toEqual(slots.map(() => null));
  });

  it("offers team-mates only and rates a longer ball as harder", () => {
    const points = [
      { x: 0, z: 0 },
      { x: 9, z: 0 },
      { x: 48, z: 0 },
    ];
    const options = passOptions(points, 0, [70, 70, 70]);
    expect(options.map((o) => o.index)).not.toContain(0);
    expect(options.find((o) => o.index === 1)!.level).toBe("easy");
    expect(options.find((o) => o.index === 2)!.level).toBe("hard");
    expect(passOptions(points, -1, [])).toEqual([]);
  });
});

describe("board camera", () => {
  it.each([
    [900, 522, 1, false],
    [900, 522, 0, false],
    [360, 482, 1, true],
    [360, 482, 0.4, true],
  ])("fits %sx%s at tilt %s and finds the turf under the pointer", (w, h, tilt, upright) => {
    const view = boardView(w, h, tilt, upright);
    for (const x of [-FIELD_X, 0, FIELD_X])
      for (const z of [-FIELD_Z, 11, FIELD_Z]) {
        const p = projectPoint(view, { x, z });
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(w);
        expect(p.y).toBeGreaterThan(0);
        expect(p.y).toBeLessThan(h);
        const back = unprojectPoint(view, p.x, p.y);
        expect(back.x).toBeCloseTo(x, 6);
        expect(back.z).toBeCloseTo(z, 6);
      }
  });
});
