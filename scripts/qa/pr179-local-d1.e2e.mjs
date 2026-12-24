import assert from "node:assert/strict";
import test from "node:test";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const CONFIG = path.join(ROOT, "wrangler.round-rollout.local.jsonc");
const CLI = path.join(ROOT, "node_modules", "wrangler", "wrangler-dist", "cli.js");

async function request(base, endpoint, method = "GET") {
  const response = await fetch(base + endpoint, { method, signal: AbortSignal.timeout(10000) });
  const json = await response.json();
  if (!response.ok) throw new Error("Local fixture " + endpoint + ": " + JSON.stringify(json));
  return json;
}

test(
  "Wrangler local D1: durable backfill, exact rows, validation and rollback",
  { timeout: 105000 },
  async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "pr179-d1-local-"));
    const port = 18790 + Math.floor(Math.random() * 2000);
    const base = "http://127.0.0.1:" + port;
    const errors = [];
    const proc = spawn(
      process.execPath,
      [
        CLI,
        "dev",
        "--local",
        "--config",
        CONFIG,
        "--ip",
        "127.0.0.1",
        "--port",
        String(port),
        "--persist-to",
        dir,
        "--log-level",
        "error",
      ],
      {
        cwd: ROOT,
        env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "true" },
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    proc.stdout.setEncoding("utf8");
    proc.stderr.setEncoding("utf8");
    proc.stdout.on("data", (x) => errors.push(String(x).slice(0, 500)));
    proc.stderr.on("data", (x) => errors.push(String(x).slice(0, 500)));
    try {
      let ready = false;
      for (let i = 0; i < 65; i++) {
        if (proc.exitCode !== null) break;
        try {
          const r = await request(base, "/health");
          if (r.ok === true) {
            ready = true;
            break;
          }
        } catch {
          // Wrangler's local emulator has not started yet.
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      assert.ok(ready, "local Wrangler must start: " + errors.join("").slice(-1100));
      const initialized = await request(base, "/initialize", "POST");
      assert.equal(initialized.phase, "building");
      const initial = await request(base, "/read?indexed=1");
      assert.equal(initial.strategy, "legacy");
      let done = false;
      let calls = 0;
      while (!done && calls < 20) {
        const step = await request(base, "/advance?limit=2", "POST");
        done = step.complete;
        calls++;
      }
      assert.equal(done, true, "backfill must finish");
      const before = await request(base, "/read");
      const validation = await request(base, "/validate", "POST");
      assert.equal(validation.phase, "validated");
      assert.equal(validation.groups, before.rows.length);
      const indexed = await request(base, "/read?indexed=1");
      assert.equal(indexed.strategy, "indexed");
      assert.deepStrictEqual(indexed.rows, before.rows);
      await request(base, "/rollback", "POST");
      const rollback = await request(base, "/read?indexed=1");
      assert.equal(rollback.strategy, "legacy");
      assert.deepStrictEqual(rollback.rows, before.rows);
      console.log(
        "LOCAL_D1_PARITY " +
          JSON.stringify({ groups: validation.groups, steps: calls, rollback: "legacy" }),
      );
    } finally {
      if (process.platform === "win32" && Number.isSafeInteger(proc.pid)) {
        spawnSync("taskkill", ["/PID", String(proc.pid), "/T", "/F"], {
          windowsHide: true,
          stdio: "ignore",
        });
      } else {
        proc.kill("SIGTERM");
      }
      proc.stdout.destroy();
      proc.stderr.destroy();
      rmSync(dir, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 });
    }
  },
);
