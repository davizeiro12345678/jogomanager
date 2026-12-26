import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { createGoalNetSurface, restingNet } from "./goal-net-surface";
import reference from "./goal-net-reference.json";
import type { SimView } from "./sim";

it("keeps conservative bounds for culling both dynamically moving goal nets", () => {
  for (const side of [-1, 1]) {
    const sim = {
      stats: { home: { goals: 0 }, away: { goals: 0 } },
      wind: { x: 1, z: 1, strength01: 1 },
      ball: { x: side * 53.7, z: 0.3, height: 1, vx: side * 35, vz: 0 },
    } as unknown as SimView;
    const surface = createGoalNetSurface(side, "alta", sim);
    try {
      const bounds = surface.geometry.boundingSphere;
      expect(bounds).not.toBeNull();
      const sphere = bounds!;
      for (let frame = 0; frame < 120; frame++) {
        if (frame === 2) {
          sim.ball.x = side * 55;
          (side > 0 ? sim.stats.home : sim.stats.away).goals++;
        }
        surface.update(sim, 1 / 30, frame / 30);
        const positions = surface.geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let index = 0; index < positions.count; index++) {
          const dx = positions.getX(index) - sphere.center.x;
          const dy = positions.getY(index) - sphere.center.y;
          const dz = positions.getZ(index) - sphere.center.z;
          expect(dx * dx + dy * dy + dz * dz).toBeLessThanOrEqual(sphere.radius ** 2);
        }
      }
    } finally {
      surface.dispose();
    }
  }
});

it("updates the animated high-quality net without per-vertex Vector3 buffer reads", () => {
  const sim = {
    stats: { home: { goals: 0 }, away: { goals: 0 } },
    wind: { x: 0.7, z: -0.4, strength01: 0.4 },
    ball: { x: 0, z: 0, height: 1, vx: 0, vz: 0 },
  } as unknown as SimView;
  const surface = createGoalNetSurface(1, "alta", sim);
  const read = vi.spyOn(THREE.Vector3.prototype, "fromBufferAttribute");
  try {
    surface.update(sim, 1 / 30, 1 / 30);
    surface.update(sim, 1 / 30, 2 / 30);
    expect(read.mock.calls.length).toBe(0);
    expect(
      (surface.geometry.getAttribute("position") as THREE.BufferAttribute).version,
    ).toBeGreaterThan(0);
    expect(
      (surface.geometry.getAttribute("normal") as THREE.BufferAttribute).version,
    ).toBeGreaterThan(0);
  } finally {
    read.mockRestore();
    surface.dispose();
  }
});

it.each(["baixa", "media", "alta"] as const)(
  "matches the Three.js normal buffer byte for byte through wind and impact in %s",
  (quality) => {
    for (const side of [-1, 1]) {
      const sim = {
        stats: { home: { goals: 0 }, away: { goals: 0 } },
        wind: { x: 0.7, z: -0.4, strength01: 0.4 },
        ball: { x: side * 52, z: 0.3, height: 1.1, vx: side * 14, vz: 0.8 },
      } as unknown as SimView;
      const surface = createGoalNetSurface(side, quality, sim);
      try {
        for (let frame = 1; frame <= 18; frame++) {
          sim.ball.x += side * 0.5;
          if (frame === 6) (side > 0 ? sim.stats.home : sim.stats.away).goals++;
          surface.update(sim, 1 / 30, frame / 30);
          if (frame % 2 !== 0) continue;
          for (const { geometry } of surface.panels) {
            const reference = geometry.clone();
            reference.computeVertexNormals();
            expect(geometry.getAttribute("normal").array).toEqual(
              reference.getAttribute("normal").array,
            );
            reference.dispose();
          }
        }
      } finally {
        surface.dispose();
      }
    }
  },
);

it.each(["baixa", "media"] as const)(
  "preserves recorded panel contacts, wind, positions, normals and texture repeats in one %s draw",
  (quality) => {
    for (const side of [-1, 1]) {
      const sim = {
        stats: { home: { goals: 0 }, away: { goals: 0 } },
        wind: { x: 0.7, z: -0.4, strength01: 0.4 },
        ball: { x: 0, z: 0, height: 1, vx: 0, vz: 0 },
      } as unknown as SimView;
      const surface = createGoalNetSurface(side, quality, sim);
      try {
        expect(surface.geometry.groups).toHaveLength(0);
        for (let tick = 1; tick <= 60; tick++) {
          Object.assign(sim.ball, {
            x: side * (50.5 + tick * 0.3),
            z: Math.sin(tick * 0.17),
            height: 1 + 0.3 * Math.sin(tick * 0.1),
            vx: side * 9,
            vz: 1.7,
          });
          if (tick === 20) (side > 0 ? sim.stats.home : sim.stats.away).goals++;
          surface.update(sim, 1 / 30, tick / 30);
          const frame = reference.records.find(
            (r) => r.quality === quality && r.side === side && r.tick === tick,
          );
          if (!frame) continue;
          expect(surface.geometry.index!.count).toBe(
            frame.panels.reduce((n, p) => n + p.indices, 0),
          );
          for (const panel of frame.panels) {
            const output = surface.panels.find((p) => p.face === panel.face)!;
            for (const sample of panel.samples) {
              const index = output.offset + sample.index,
                p = surface.geometry.getAttribute("position"),
                n = surface.geometry.getAttribute("normal"),
                uv = surface.geometry.getAttribute("uv");
              const actual = [
                p.getX(index),
                p.getY(index),
                p.getZ(index),
                n.getX(index),
                n.getY(index),
                n.getZ(index),
                uv.getX(index),
                uv.getY(index),
              ];
              actual.forEach((value, i) => expect(value).toBeCloseTo(sample.values[i]!, 5));
            }
          }
        }
      } finally {
        surface.dispose();
      }
    }
  },
);

it("moves the net once when a live ball is caught, and never before it arrives", () => {
  for (const side of [-1, 1]) {
    const sim = {
      stats: { home: { goals: 0 }, away: { goals: 0 } },
      wind: { x: 0, z: 0, strength01: 0 },
      ball: { x: side * 50, z: 1, height: 1.2, vx: side * 24, vz: 0 },
    } as unknown as SimView;
    const surface = createGoalNetSurface(side, "media", sim);
    try {
      const back = surface.panels.find((panel) => panel.face === "back")!;
      const impact = vi.spyOn(back.wave, "impact");
      // The score and the stopped velocity arrive while the drawn ball still travels.
      const path = [50.8, 51.6, 52.4, 53.2, 53.7, 54.1, 54.18, 54.16, 54.1, 54.05];
      path.forEach((x, frame) => {
        sim.ball.x = side * x;
        if (frame === 3) (side > 0 ? sim.stats.home : sim.stats.away).goals++;
        if (frame === 4) sim.ball.vx = side * -1.2;
        surface.update(sim, 1 / 30, frame / 30);
        if (x < 54) expect(impact).not.toHaveBeenCalled();
      });
      expect(impact).toHaveBeenCalledTimes(1);
      const [u, v, speed] = impact.mock.calls[0]!;
      expect(u).toBeCloseTo(0.5 - side / 7.32, 6);
      expect(v).toBeCloseTo(1 - 1.2 / 2.44, 6);
      expect(speed).toBeCloseTo(24, 6);
    } finally {
      surface.dispose();
    }
  }
});

it("rests out of the picture, and wakes for the lens, the ball and a goal", () => {
  for (const side of [-1, 1]) {
    const sim = {
      stats: { home: { goals: 0 }, away: { goals: 0 } },
      ball: { x: 0, z: 0, height: 0, vx: 0, vz: 0 },
    } as unknown as SimView;
    const update = vi.fn();
    const net = restingNet(side, { update });
    const frames = (seconds: number) => {
      update.mockClear();
      for (let i = 0; i < seconds * 60; i++) net.tick(sim, 1 / 60, i / 60);
      return update.mock.calls.length;
    };
    // The first step has to be long enough to write the resting shape.
    net.tick(sim, 1 / 60, 0);
    expect(update.mock.calls[0]![1]).toBeGreaterThan(1 / 30);
    frames(2);
    expect(frames(1)).toBe(0);
    // One frame late, and never with the whole rest in one step.
    net.seen();
    net.tick(sim, 1 / 60, 9);
    expect(update.mock.calls.map((call) => call[1])).toEqual([0.05]);
    sim.ball.x = side * 30;
    expect(frames(1)).toBe(60);
    sim.ball.x = side * -50;
    expect(frames(4)).toBeLessThan(100);
    // Old rules restart from the middle as soon as the ball is in: the cloth
    // still has to swing, and to hang still before it sleeps.
    (side > 0 ? sim.stats.home : sim.stats.away).goals++;
    expect(frames(1)).toBe(60);
    frames(1);
    expect(frames(1)).toBe(0);
  }
});

it("falls asleep hanging still after a goal nobody saw", () => {
  const sim = {
    stats: { home: { goals: 0 }, away: { goals: 0 } },
    ball: { x: 0, z: 0, height: 1, vx: 0, vz: 0 },
  } as unknown as SimView;
  const surface = createGoalNetSurface(1, "alta", sim);
  const net = restingNet(1, surface);
  const shape = () =>
    Float32Array.from((surface.geometry.getAttribute("position") as THREE.BufferAttribute).array);
  try {
    for (let i = 0; i < 180; i++) net.tick(sim, 1 / 60, i / 60);
    const still = shape();
    sim.stats.home.goals++;
    let swing = 0;
    for (let i = 0; i < 180; i++) {
      net.tick(sim, 1 / 60, 3 + i / 60);
      const now = shape();
      if (i < 40) swing = Math.max(swing, ...now.map((value, k) => Math.abs(value - still[k]!)));
    }
    expect(swing).toBeGreaterThan(0.05);
    expect(Math.max(...shape().map((value, k) => Math.abs(value - still[k]!)))).toBeLessThan(0.03);
  } finally {
    surface.dispose();
  }
});

it("skips the normals nobody reads and moves the cloth all the same", () => {
  const sim = {
    stats: { home: { goals: 0 }, away: { goals: 0 } },
    wind: { x: 0.7, z: -0.4, strength01: 0.4 },
    ball: { x: 0, z: 0, height: 1, vx: 0, vz: 0 },
  } as unknown as SimView;
  const [full, bare] = [0, 1].map(() => createGoalNetSurface(1, "alta", sim));
  try {
    for (let frame = 1; frame <= 30; frame++) {
      full!.update(sim, 1 / 30, frame / 30);
      bare!.update(sim, 1 / 30, frame / 30, false);
    }
    const of = (surface: typeof full, name: string) =>
      surface!.geometry.getAttribute(name) as THREE.BufferAttribute;
    expect(of(bare, "position").array).toEqual(of(full, "position").array);
    expect(of(full, "normal").version).toBeGreaterThan(0);
    expect(of(bare, "normal").version).toBe(0);
  } finally {
    full!.dispose();
    bare!.dispose();
  }
});
