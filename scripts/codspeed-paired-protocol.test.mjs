import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const workflow = readFileSync(
  new URL("../.github/workflows/codspeed.yml", import.meta.url),
  "utf8",
);
const harness = readFileSync(new URL("./codspeed-paired-walltime.mjs", import.meta.url), "utf8");

// The ABBA runner is an independent same-machine release gate, not a CodSpeed
// WallTime observation on an uncalibrated shared GitHub runner.
describe("independent same-runner ABBA protocol", () => {
  it("collects ABBA samples on the same CI runner without exporting misleading CodSpeed WallTime", () => {
    const pairedJob = workflow.split(/\n  paired-walltime:\s*\n/)[1];
    assert.ok(pairedJob, "Missing paired walltime job");
    assert.match(pairedJob, /runs-on: ubuntu-24\.04/);
    assert.match(pairedJob, /run: node --import tsx scripts\/codspeed-paired-walltime\.mjs/);
    assert.doesNotMatch(pairedJob, /uses: CodSpeedHQ\/action@/);
  });

  it("keeps standalone sampling free of CodSpeed plugin hooks that can skew observations", () => {
    assert.doesNotMatch(harness, /withCodSpeed|getCodspeedRunnerMode/);
    assert.match(harness, /new Bench\(/);
    assert.match(harness, /base-a.*head-a.*head-b.*base-b/s);
  });

  it("counts samples without requiring retained raw sample arrays", () => {
    assert.match(harness, /result\.latency\.samplesCount/);
    assert.doesNotMatch(harness, /result\.latency\.samples\.length/);
  });

  it("retains simulated CodSpeed history as an independent profiling source", () => {
    assert.match(workflow, /mode: simulation/);
    assert.match(workflow, /npm run bench/);
  });
});
