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

  it("runs every measurement inside the checkout it measures", () => {
    // tsx resolves the `@/` alias with the tsconfig of the working directory.
    // Measuring the base from the candidate's directory silently loaded 21 files
    // of the candidate into the base rounds and hid regressions in them.
    const launches = harness.match(/execFileSync\(\s*process\.execPath/g) ?? [];
    const isolated = harness.match(/cwd: directory, stdio: "inherit"/g) ?? [];
    assert.ok(launches.length > 0);
    assert.equal(isolated.length, launches.length);
  });

  it("measures both sides without V8's pretenuring guess", () => {
    // One launcher serves base and head, so neither side can get other flags.
    assert.match(harness, /const engineFlags = \["--no-allocation-site-pretenuring"\];/);
    assert.match(
      harness,
      /execFileSync\(\s*process\.execPath,\s*\[\.\.\.process\.execArgv, \.\.\.engineFlags,/,
    );
    assert.match(harness, /measurement: \{\s*engineFlags,/);
  });

  it("refuses a recording that does not contain the suite it executed", () => {
    assert.match(harness, /Object\.hasOwn\(code, `src\/game\/benchmarks\/\$\{file\}\.ts`\)/);
  });

  it("decides what blocks from the recorded code, not from the paths of the diff", () => {
    // The match suite also executes src/lib and src/integrations, so a diff
    // outside src/game/ can still slow it down.
    assert.doesNotMatch(workflow, /UNATTRIBUTED|git diff --name-only/);
    assert.match(workflow, /codspeed-measured-code\.test\.mjs/);
  });

  it("retains simulated CodSpeed history as an independent profiling source", () => {
    assert.match(workflow, /mode: simulation/);
    assert.match(workflow, /npm run bench/);
  });
});
