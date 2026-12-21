import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { evaluatePairedReport } from "./codspeed-paired-gate.mjs";

function pairedReport() {
  const sample = (medianMs, p99Ms = 3, samples = 512) => ({ medianMs, p99Ms, samples });
  return {
    protocol: "Standalone Walltime, ABBA, one runner, same Node and shared node_modules",
    base: "a".repeat(40),
    head: "b".repeat(40),
    node: "v24.22.0",
    cpu: "Test Intel Xeon CPU",
    benchmarks: Array.from({ length: 16 }, (_, index) => ({
      name: `bench-${index}`,
      rounds: {
        "base-a": sample(1),
        "base-b": sample(1),
        "head-a": sample(0.9),
        "head-b": sample(0.9),
      },
    })),
  };
}

describe("same-runner paired-walltime release gate", () => {
  it("accepts all 16 benchmarks when median and tails improve", () => {
    const result = evaluatePairedReport(pairedReport());
    assert.equal(result.failures.length, 0);
    assert.equal(result.benchmarks, 16);
  });

  it("accepts the provenance string of the stabilised harness", () => {
    const report = pairedReport();
    report.protocol =
      "Standalone Walltime, ABBA, one runner, same Node and shared node_modules, fresh process per suite, mirrored suite order, equalised burn and warm-up per slot";
    report.measurement = {
      timeMs: 400,
      warmupTimeMs: 600,
      burnMs: 1500,
      slotOrder: ["base-a:match,season,rig", "head-a:rig,season,match"],
    };
    const result = evaluatePairedReport(report);
    assert.equal(result.failures.length, 0);
  });

  it("blocks a confirmed 4% regression regardless of headline labels", () => {
    const report = pairedReport();
    report.benchmarks[3].rounds["head-a"].medianMs = 1.04;
    report.benchmarks[3].rounds["head-b"].medianMs = 1.04;
    const result = evaluatePairedReport(report);
    assert.ok(result.failures.some((failure) => failure.includes("bench-3")));
  });

  it("rejects missing benchmarks and malformed measurements", () => {
    const incomplete = pairedReport();
    incomplete.benchmarks.pop();
    assert.throws(() => evaluatePairedReport(incomplete), /16/);

    const invalid = pairedReport();
    invalid.benchmarks[0].rounds["head-a"].medianMs = 0;
    assert.throws(() => evaluatePairedReport(invalid), /positive/);
  });

  it("warns when severe p99 spikes lack enough samples", () => {
    const report = pairedReport();
    report.benchmarks[2].rounds["head-a"] = { medianMs: 0.9, p99Ms: 11, samples: 64 };
    report.benchmarks[2].rounds["head-b"] = { medianMs: 0.9, p99Ms: 17, samples: 64 };
    const result = evaluatePairedReport(report);
    assert.ok(result.warnings.some((warning) => warning.includes("bench-2")));
    assert.equal(result.failures.length, 0);
  });

  it("blocks repeatable material p99 regressions with enough samples", () => {
    const report = pairedReport();
    report.benchmarks[2].rounds["head-a"].p99Ms = 11;
    report.benchmarks[2].rounds["head-b"].p99Ms = 17;
    const result = evaluatePairedReport(report);
    assert.ok(result.failures.some((failure) => failure.includes("bench-2")));
  });

  it("does not fail on runner noise that identical code reproduces", () => {
    const report = pairedReport();
    // The two base rounds of the same commit already differ by 12%.
    report.benchmarks[5].rounds["base-a"].medianMs = 1;
    report.benchmarks[5].rounds["base-b"].medianMs = 1.12;
    report.benchmarks[5].rounds["head-a"].medianMs = 1.05;
    report.benchmarks[5].rounds["head-b"].medianMs = 1.08;
    const result = evaluatePairedReport(report);
    assert.equal(result.failures.length, 0);
    assert.ok(result.warnings.some((warning) => warning.includes("bench-5")));
  });

  it("does not certify a median when the candidate's own rounds disagree", () => {
    const report = pairedReport();
    // Observed on a contended runner: base reproduces, head does not.
    report.benchmarks[6].rounds["base-a"].medianMs = 4.65;
    report.benchmarks[6].rounds["base-b"].medianMs = 3.83;
    report.benchmarks[6].rounds["head-a"].medianMs = 6.21;
    report.benchmarks[6].rounds["head-b"].medianMs = 3.75;
    const result = evaluatePairedReport(report);
    assert.equal(result.failures.length, 0);
    assert.ok(
      result.warnings.some(
        (warning) => warning.includes("bench-6") && warning.includes("not certifiable"),
      ),
    );
  });

  it("still fails when both sides reproduce and the regression is real", () => {
    const report = pairedReport();
    report.benchmarks[9].rounds["base-a"].medianMs = 2;
    report.benchmarks[9].rounds["base-b"].medianMs = 2.02;
    report.benchmarks[9].rounds["head-a"].medianMs = 2.2;
    report.benchmarks[9].rounds["head-b"].medianMs = 2.21;
    const result = evaluatePairedReport(report);
    assert.ok(result.failures.some((failure) => failure.includes("bench-9")));
  });

  it("requires a regression to appear in both head rounds", () => {
    const report = pairedReport();
    // Head rounds disagree by 7.7%, so only the worse round shows the increase.
    report.benchmarks[7].rounds["head-a"].medianMs = 1.12;
    report.benchmarks[7].rounds["head-b"].medianMs = 1.04;
    const result = evaluatePairedReport(report);
    assert.equal(result.failures.length, 0);
    assert.ok(
      result.warnings.some(
        (warning) => warning.includes("bench-7") && warning.includes("not confirmed"),
      ),
    );
  });

  describe("when the measured code is byte-identical on both sides", () => {
    const hash = (character) => character.repeat(64);
    const files = {
      "src/game/benchmarks/season.ts": hash("1"),
      "src/game/season.ts": hash("2"),
    };

    /** bench-11 regresses by 5% in both rounds; only its code evidence varies. */
    function regressedReport(code) {
      const report = pairedReport();
      report.benchmarks[11].suite = "season";
      report.benchmarks[11].rounds["head-a"].medianMs = 1.05;
      report.benchmarks[11].rounds["head-b"].medianMs = 1.05;
      if (code) report.code = { season: code };
      return report;
    }
    const blocks = (report) =>
      evaluatePairedReport(report).failures.some((failure) => failure.includes("bench-11"));

    it("reports the regression as a warning that names the evidence", () => {
      const result = evaluatePairedReport(regressedReport({ base: files, head: { ...files } }));
      assert.deepEqual(result.failures, []);
      const warning = result.warnings.find((entry) => entry.includes("bench-11"));
      assert.match(warning, /\+5\.00%/);
      assert.match(warning, /all 2 files it executes are byte-identical/);
    });

    it("also reports a repeated p99 spike as a warning", () => {
      const report = pairedReport();
      report.benchmarks[2].suite = "season";
      report.benchmarks[2].rounds["head-a"].p99Ms = 11;
      report.benchmarks[2].rounds["head-b"].p99Ms = 17;
      report.code = { season: { base: files, head: { ...files } } };
      const result = evaluatePairedReport(report);
      assert.deepEqual(result.failures, []);
      assert.ok(result.warnings.some((entry) => entry.includes("bench-2: repeated p99 spike")));

      report.code.season.head["src/game/season.ts"] = hash("3");
      const changed = evaluatePairedReport(report);
      assert.ok(changed.failures.some((entry) => entry.includes("bench-2: repeated p99 spike")));
    });

    it("keeps blocking when one byte of one file changed", () => {
      const head = { ...files, "src/game/season.ts": hash("3") };
      assert.ok(blocks(regressedReport({ base: files, head })));
    });

    it("keeps blocking when a file was added or removed", () => {
      const more = { ...files, "src/game/standings.ts": hash("4") };
      assert.ok(blocks(regressedReport({ base: files, head: more })));
      assert.ok(blocks(regressedReport({ base: more, head: files })));
    });

    it("keeps blocking when the evidence is missing, empty or malformed", () => {
      assert.ok(blocks(regressedReport()));
      assert.ok(blocks(regressedReport({ base: files })));
      assert.ok(blocks(regressedReport({ base: {}, head: {} })));
      for (const invalid of [null, "not-a-hash", `${hash("1")}0`]) {
        const unhashed = { ...files, "src/game/season.ts": invalid };
        assert.ok(blocks(regressedReport({ base: unhashed, head: { ...unhashed } })));
      }
    });

    it("keeps blocking when the record does not contain the suite itself", () => {
      // The manifests are always recorded, so equal manifests alone prove only
      // that the recorder missed the modules.
      const manifests = { "package.json": hash("5"), "tsconfig.json": hash("6") };
      assert.ok(blocks(regressedReport({ base: manifests, head: { ...manifests } })));
    });

    it("never lends the evidence of one suite to another", () => {
      const report = regressedReport({ base: files, head: { ...files } });
      report.benchmarks[11].suite = "match";
      assert.ok(blocks(report));
      delete report.benchmarks[11].suite;
      assert.ok(blocks(report));
    });

    it("exits with an error only when a finding blocks, and says why", () => {
      const scratch = mkdtempSync(join(tmpdir(), "codspeed-gate-test-"));
      const gate = fileURLToPath(new URL("./codspeed-paired-gate.mjs", import.meta.url));
      const run = (code) => {
        const file = join(scratch, "report.json");
        writeFileSync(file, JSON.stringify(regressedReport(code)));
        return spawnSync(process.execPath, [gate, file], { encoding: "utf8" });
      };
      try {
        const identical = run({ base: files, head: files });
        assert.equal(identical.status, 0);
        assert.match(identical.stdout, /season: 2 files, byte-identical/);
        assert.match(identical.stderr, /WARNING bench-11/);
        for (const code of [{ base: files, head: {} }, undefined]) {
          const blocked = run(code);
          assert.equal(blocked.status, 1);
          assert.match(blocked.stdout, /season: the measured code changed or was not recorded/);
          assert.match(blocked.stderr, /REGRESSION bench-11/);
        }
      } finally {
        rmSync(scratch, { recursive: true, force: true });
      }
    });
  });
});
