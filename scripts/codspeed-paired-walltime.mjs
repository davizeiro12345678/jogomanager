import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import os from "node:os";
import { Bench } from "tinybench";
import { recordMeasuredCode } from "./codspeed-measured-code.mjs";

const workloads = {
  match: ["registerMatchBenchmarks", 8],
  season: ["registerSeasonBenchmarks", 4],
  rig: ["registerRigBenchmarks", 4],
};
const minimumSamples = 250;
// CodSpeed reported the same commit at +10.79% and +22.26% on two consecutive
// runs while `base-a` and `base-b` themselves differed by 7% and 29%. Two of the
// three sources of that spread are positional: the first suite of the first slot
// ran on a cold, boosted CPU, and `replay codec` was always the first suite in
// every slot. Both are fixed below with a fixed burn and a mirrored suite order.
//
// The sample window stays at the values that were measured to be stable for the
// allocation-heavy replay codec: extending it to 400 ms with a 600 ms warm-up
// made `decodeReplay` diverge by 39.80% between two identical code bases (base
// p99 72-106 ms against 9 ms on the candidate) because the longer runs changed
// the garbage-collection cadence inside the sample window. Measurement hygiene,
// not a looser limit: the gate below still rejects any confirmed regression.
const measurementTimeMs = 200;
const warmupTimeMs = 50;
const burnMs = 1_500;
// V8 sometimes guesses that new objects will live long and allocates them in the
// old generation. Whether it does so varies between identical processes, and it
// moves `decodeReplay` between two patterns: a lower median with long pauses, or
// a median about 20% higher with almost none. Without the guess the same code
// repeats, and a really slower decoder is caught every time instead of half.
const engineFlags = ["--no-allocation-site-pretenuring"];

/** Equalise the CPU boost/thermal state every slot starts from. The first suite
 * of the first slot used to run on a cold, boosted CPU and always looked
 * faster, which biased every CPU-bound benchmark against the candidate. */
function burnCpu(milliseconds) {
  const deadline = performance.now() + milliseconds;
  let sink = 0;
  let step = 0;
  while (performance.now() < deadline) {
    for (let inner = 0; inner < 20_000; inner += 1) sink += Math.sqrt((step += 1) % 997);
  }
  assert.ok(Number.isFinite(sink), "CPU burn must not be optimised away");
}

async function registerSuite(directory, file, bench) {
  assert.ok(Object.hasOwn(workloads, file), `Unknown benchmark suite: ${file}`);
  const suite = await import(pathToFileURL(join(directory, "src/game/benchmarks", file + ".ts")));
  suite[workloads[file][0]](bench);
}

/** Run every benchmark once, untimed, and save which files that executed. */
async function recordSuite(directory, file, output) {
  const finish = recordMeasuredCode(directory);
  const bench = new Bench({ time: 0, iterations: 1, warmup: false });
  await registerSuite(directory, file, bench);
  bench.runSync();
  assert.equal(bench.tasks.length, workloads[file][1], `Missing ${file} benchmarks`);
  for (const { name, result } of bench.tasks) assert.ok(result && !result.error, name);
  const code = finish();
  assert.ok(Object.hasOwn(code, `src/game/benchmarks/${file}.ts`), `${file} was not recorded`);
  await writeFile(output, JSON.stringify(code));
}

async function measureSuite(directory, label, file, output) {
  const bench = new Bench({
    time: measurementTimeMs,
    warmupTime: warmupTimeMs,
    iterations: minimumSamples,
  });
  const namespaced = {
    add(name, fn, options) {
      bench.add(label + "/" + name, fn, options);
      return namespaced;
    },
  };
  await registerSuite(directory, file, namespaced);
  burnCpu(burnMs);
  bench.runSync();
  assert.equal(bench.tasks.length, workloads[file][1], `Missing ${file} benchmarks`);
  const rows = bench.tasks.map(({ name, result }) => {
    assert.ok(result && !result.error && !result.aborted, name);
    assert.ok(Number.isFinite(result.latency.p50) && result.latency.p50 > 0, name);
    assert.ok(result.latency.samplesCount >= minimumSamples, `Too few samples for ${name}`);
    return {
      name: name.slice(label.length + 1),
      medianMs: result.latency.p50,
      p99Ms: result.latency.p99,
      samples: result.latency.samplesCount,
    };
  });
  await writeFile(output, JSON.stringify(rows));
}

if (process.argv[2] === "--suite") {
  await measureSuite(...process.argv.slice(3));
  process.exit(0);
}
if (process.argv[2] === "--code") {
  await recordSuite(...process.argv.slice(3));
  process.exit(0);
}

/** tsx takes the `@/` alias from the working directory, so each side must run in
 * its own checkout: the base rounds used to load 21 files of the candidate. */
async function runIn(directory, mode, args, output) {
  execFileSync(
    process.execPath,
    [...process.execArgv, ...engineFlags, import.meta.filename, mode, directory, ...args, output],
    { cwd: directory, stdio: "inherit" },
  );
  return JSON.parse(await readFile(output, "utf8"));
}

const [basePath, headPath, output] = process.argv.slice(2);
assert.ok(basePath && headPath && output, "Usage: BASE HEAD OUTPUT");
const base = resolve(basePath);
const head = resolve(headPath);
const results = new Map();
const code = {};
const scratch = await mkdtemp(join(os.tmpdir(), "codspeed-abba-"));
const suiteOrder = Object.keys(workloads);
// Each side gets one forward and one reversed slot so a thermal ramp inside a
// slot cannot systematically favour base (or head) for the suite it runs first.
const slots = [
  { label: "base-a", directory: base, order: suiteOrder },
  { label: "head-a", directory: head, order: [...suiteOrder].reverse() },
  { label: "head-b", directory: head, order: suiteOrder },
  { label: "base-b", directory: base, order: [...suiteOrder].reverse() },
];
try {
  for (const { label, directory, order } of slots) {
    for (const file of order) {
      // Give each suite its own V8 heap. Large replay allocations must not
      // influence the later geometry measurements through GC or JIT state.
      const sample = join(scratch, `${label}-${file}.json`);
      for (const { name, ...row } of await runIn(directory, "--suite", [label, file], sample)) {
        const comparison = results.get(name) ?? { suite: file, rounds: {} };
        assert.ok(!comparison.rounds[label], `Duplicate benchmark: ${label}/${name}`);
        comparison.rounds[label] = row;
        results.set(name, comparison);
      }
    }
  }
  // Recorded after the last timed sample and in separate processes, so this
  // evidence cannot influence the measurements.
  for (const file of suiteOrder) {
    code[file] = {
      base: await runIn(base, "--code", [file], join(scratch, `code-base-${file}.json`)),
      head: await runIn(head, "--code", [file], join(scratch, `code-head-${file}.json`)),
    };
  }
} finally {
  await rm(scratch, { recursive: true, force: true });
}
assert.equal(results.size, 16);

const benchmarks = [...results.entries()].map(([name, { suite, rounds }]) => {
  assert.equal(Object.keys(rounds).length, 4, name);
  const baseMs = (rounds["base-a"].medianMs + rounds["base-b"].medianMs) / 2;
  const headMs = (rounds["head-a"].medianMs + rounds["head-b"].medianMs) / 2;
  return { name, suite, baseMs, headMs, latencyChangePercent: 100 * (headMs / baseMs - 1), rounds };
});
const commit = (cwd) =>
  execFileSync("git", ["rev-parse", "HEAD"], { cwd, encoding: "utf8" }).trim();
const report = {
  protocol:
    "Standalone Walltime, ABBA, one runner, same Node and shared node_modules, fresh process per suite, mirrored suite order, equalised burn and warm-up per slot",
  minimumSamples,
  measurement: {
    engineFlags,
    timeMs: measurementTimeMs,
    warmupTimeMs,
    burnMs,
    slotOrder: slots.map(({ label, order }) => `${label}:${order.join(",")}`),
  },
  base: commit(base),
  head: commit(head),
  node: process.version,
  cpu: os.cpus()[0]?.model,
  code,
  benchmarks,
};
await mkdir(dirname(resolve(output)), { recursive: true });
await writeFile(output, JSON.stringify(report, null, 2) + "\n");
console.table(
  benchmarks.map(({ name, baseMs, headMs, latencyChangePercent }) => ({
    name,
    baseMs,
    headMs,
    latencyChangePercent,
  })),
);
