import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import * as THREE from "three";
import { createGoalNetSurface as Candidate } from "../src/game/goal-net-surface.ts";

const alternate = process.argv.find((x) => x.startsWith("--baseline="))?.slice(11);
const Baseline = alternate
  ? (await import(new URL(alternate, import.meta.url))).createGoalNetSurface
  : Candidate;
assert.equal(typeof Baseline, "function");

const frames = 240;
const createSim = () => ({
  stats: { home: { goals: 0 }, away: { goals: 0 } },
  wind: { x: 0.7, z: -0.4, strength01: 0.4 },
  ball: { x: 0, z: 0, height: 1, vx: 0, vz: 0 },
});

function exercise(factory, capture = false) {
  const sim = createSim();
  const surfaces = [-1, 1].map((side) => factory(side, "alta", sim));
  let output;
  try {
    const started = performance.now();
    for (let tick = 1; tick <= frames; tick++) {
      sim.ball.x = 49 + 0.21 * tick;
      sim.ball.z = Math.sin(tick * 0.17) * 3.1;
      sim.ball.height = 0.7 + 0.45 * Math.sin(tick * 0.11);
      sim.ball.vx = 8 + 2 * Math.sin(tick * 0.03);
      sim.ball.vz = 2 * Math.cos(tick * 0.08);
      if (tick === 65) sim.stats.home.goals++;
      if (tick === 160) sim.stats.away.goals++;
      for (const surface of surfaces) surface.update(sim, 1 / 30, tick / 30);
    }
    const elapsedMs = performance.now() - started;
    output = { elapsedMs };
    if (capture) {
      output.samples = surfaces.map((surface) => ({
        positions: Array.from(surface.geometry.getAttribute("position").array),
        normals: Array.from(surface.geometry.getAttribute("normal").array),
        version: surface.geometry.getAttribute("position").version,
        normalVersion: surface.geometry.getAttribute("normal").version,
      }));
    }
  } finally {
    for (const surface of surfaces) surface.dispose();
  }
  return output;
}

const checkA = exercise(Baseline, true);
const checkB = exercise(Candidate, true);
let maxDifference = 0;
for (let side = 0; side < 2; side++) {
  const a = checkA.samples[side];
  const b = checkB.samples[side];
  for (const attribute of ["positions", "normals"]) {
    assert.equal(a[attribute].length, b[attribute].length);
    for (let index = 0; index < a[attribute].length; index++) {
      const diff = Math.abs(a[attribute][index] - b[attribute][index]);
      if (diff > maxDifference) maxDifference = diff;
    }
  }
  assert.equal(a.version, b.version);
  assert.equal(a.normalVersion, b.normalVersion);
}
assert.ok(maxDifference < 1e-5, "geometry differs by " + maxDifference);
for (let i = 0; i < 3; i++) {
  exercise(Baseline);
  exercise(Candidate);
}
const runs = { baseline: [], candidate: [] };
for (let i = 0; i < 12; i++) {
  const order =
    i % 2
      ? [
          ["candidate", Candidate],
          ["baseline", Baseline],
        ]
      : [
          ["baseline", Baseline],
          ["candidate", Candidate],
        ];
  for (const [name, factory] of order) runs[name].push(exercise(factory).elapsedMs);
}
const median = (xs) => {
  const sorted = [...xs].sort((a, b) => a - b);
  return (sorted[5] + sorted[6]) / 2;
};
const base = median(runs.baseline);
const next = median(runs.candidate);
console.log(
  "GOAL_NET_SURFACE_ABBA",
  JSON.stringify({
    node: process.version,
    platform: process.platform,
    workload: "2 x four-panel alta nets, 240 x 30Hz deterministic ticks, 12 ABBA pairs",
    baselineSource: alternate || "candidate A/A",
    geometryMaxAbsDifference: maxDifference,
    medianMs: { baseline: base, candidate: next },
    speedup: base / next,
    baselineSamplesMs: runs.baseline,
    candidateSamplesMs: runs.candidate,
  }),
);
