/**
 * Reproducible CPU microbenchmark for presentation-only goal-net cloth.
 * Run on both revisions with:
 *   node --import tsx scripts/bench-net-cloth.mjs
 * Compare medians on the same host / Node version, with background load low.
 * Does NOT claim an end-to-end GPU or match FPS improvement.
 */
import { performance } from "node:perf_hooks";
import { NetDynamics } from "../src/game/net-dynamics.ts";

const panels = 8;
const columns = 28;
const rows = 16;
const frames = 260;
const iterations = 10;
function workload() {
  const nets = Array.from({ length: panels }, () => new NetDynamics(columns, rows));
  for (let frame = 0; frame < frames; frame++) {
    if (frame === 5 || frame === 135) {
      for (const net of nets) net.impact(0.43, 0.52, frame === 5 ? 23 : 16);
    }
    const wind = frame % 180 < 140 ? 0.32 : 0;
    for (const net of nets) net.step(1 / 60, frame / 60, wind);
  }
  let checksum = 0;
  for (const net of nets)
    for (let index = 0; index < net.displacement.length; index += 17)
      checksum += net.displacement[index];
  return checksum;
}
const times = [];
for (let iteration = 0; iteration < 2; iteration++) workload();
let checksum = 0;
for (let iteration = 0; iteration < iterations; iteration++) {
  const started = performance.now();
  checksum += workload();
  times.push(performance.now() - started);
}
const ordered = [...times].sort((a, b) => a - b);
console.log(
  JSON.stringify({
    benchmark: "net-cloth-visual-cpu",
    node: process.version,
    platform: process.platform,
    panels,
    columns,
    rows,
    frames,
    iterations,
    medianMs: ordered[Math.floor(iterations / 2)],
    p95Ms: ordered[Math.ceil(iterations * 0.95) - 1],
    minMs: ordered[0],
    maxMs: ordered[ordered.length - 1],
    checksum,
    samplesMs: times,
  }),
);
