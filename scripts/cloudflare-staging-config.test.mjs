import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, mkdir, writeFile, access, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { stagingWorkerConfig } from "./cloudflare-staging-config.mjs";

const url = "https://skycnsjbcqmsaejaairl.supabase.co";
const env = {
  VITE_SUPABASE_URL: url,
  VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
  VITE_PAYMENTS_CLIENT_TOKEN: "pk_test_fixture",
};
const base = {
  name: "jogomanager-web",
  main: "index.mjs",
  assets: { directory: "../public", binding: "ASSETS" },
  routes: [{ pattern: "jogomanager.com", custom_domain: true }],
  vars: { PAYMENTS_ENVIRONMENT: "live" },
  previews: {
    vars: { PUBLIC_HTML_EDGE_CACHE_ENABLED: "1" },
    d1_databases: [{ binding: "SPORTS_DB", database_id: "fixture" }],
  },
};

test("isolates staging and never inherits production routes or variables", () => {
  const config = stagingWorkerConfig(base, env);
  assert.equal(config.name, "jogomanager-web-staging");
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.equal(Object.hasOwn(config, "previews"), false);
  assert.deepEqual(config.routes, []);
  assert.equal(config.vars.SUPABASE_URL, url);
  assert.equal(config.vars.PAYMENTS_ENVIRONMENT, "sandbox");
  assert.equal(config.vars.GUEST_CHECKOUT_LIVE_ENABLED, "false");
  assert.deepEqual(config.assets, base.assets);
});

test("rejects production project and mismatching server project", () => {
  const production = "https://lguqnwvsfeefxamzeyos.supabase.co";
  assert.throws(() => stagingWorkerConfig(base, { ...env, VITE_SUPABASE_URL: production }));
  assert.throws(() => stagingWorkerConfig(base, { ...env, SUPABASE_URL: production }));
});

test("rejects live Stripe and private Supabase browser keys", () => {
  assert.throws(() =>
    stagingWorkerConfig(base, { ...env, VITE_PAYMENTS_CLIENT_TOKEN: "pk_live_fixture" }),
  );
  assert.throws(() =>
    stagingWorkerConfig(base, { ...env, VITE_SUPABASE_PUBLISHABLE_KEY: "sb_secret_fixture" }),
  );
});

test("rejects unknown resource bindings instead of copying production resources", () => {
  assert.throws(() =>
    stagingWorkerConfig(
      { ...base, d1_databases: [{ binding: "DB", database_id: "production" }] },
      env,
    ),
  );
  assert.throws(() =>
    stagingWorkerConfig({ ...base, services: [{ binding: "MATCH", service: "production" }] }, env),
  );
});

test("rejects attempts to use production settings or route", () => {
  assert.throws(() => stagingWorkerConfig(base, { ...env, PAYMENTS_ENVIRONMENT: "live" }));
  assert.throws(() => stagingWorkerConfig(base, { ...env, SITE_URL: "https://jogomanager.com" }));
  assert.throws(() =>
    stagingWorkerConfig(base, { ...env, CLOUDFLARE_SITE_ZONE: "jogomanager.com" }),
  );
});

const script = fileURLToPath(new URL("./cloudflare-staging-config.mjs", import.meta.url));

async function runPackageFixture(t, client, stripe = env.VITE_PAYMENTS_CLIENT_TOKEN) {
  const root = await mkdtemp(path.join(tmpdir(), "jm-staging-package-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const server = path.join(root, "server");
  const assets = path.join(root, "public", "assets");
  await mkdir(server, { recursive: true });
  await mkdir(assets, { recursive: true });
  const source = path.join(server, "wrangler.json");
  const destination = path.join(server, "staging.json");
  await writeFile(source, JSON.stringify(base));
  await writeFile(path.join(assets, "client.js"), client);
  await writeFile(path.join(assets, "stripe.js"), JSON.stringify(stripe));
  const result = spawnSync(process.execPath, [script, source, destination], {
    env: { ...env, PATH: process.env.PATH },
    encoding: "utf8",
  });
  return { result, destination };
}

const validClient = JSON.stringify([
  "Missing Supabase environment variable",
  url,
  env.VITE_SUPABASE_PUBLISHABLE_KEY,
]);

test("refuses a production-built browser client before writing staging config", async (t) => {
  const { result, destination } = await runPackageFixture(
    t,
    validClient.replace(url, "https://lguqnwvsfeefxamzeyos.supabase.co"),
  );
  assert.equal(result.status, 1);
  await assert.rejects(access(destination), { code: "ENOENT" });
});

test("refuses a live Stripe key embedded in the built browser", async (t) => {
  const { result, destination } = await runPackageFixture(t, validClient, "pk_live_fixture");
  assert.equal(result.status, 1);
  await assert.rejects(access(destination), { code: "ENOENT" });
});

test("refuses a different sandbox Stripe key embedded in the built browser", async (t) => {
  const { result, destination } = await runPackageFixture(t, validClient, "pk_test_other");
  assert.equal(result.status, 1);
  await assert.rejects(access(destination), { code: "ENOENT" });
});

test("generates staging config only for the matching compiled browser", async (t) => {
  const { result, destination } = await runPackageFixture(t, validClient);
  assert.equal(result.status, 0, result.stderr);
  await access(destination);
});

test("refuses a missing compiled Stripe key", async (t) => {
  const { result, destination } = await runPackageFixture(t, validClient, "");
  assert.equal(result.status, 1);
  await assert.rejects(access(destination), { code: "ENOENT" });
});

test("refuses mixed staging and production Supabase projects", async (t) => {
  const { result, destination } = await runPackageFixture(
    t,
    validClient + JSON.stringify("https://lguqnwvsfeefxamzeyos.supabase.co"),
  );
  assert.equal(result.status, 1);
  await assert.rejects(access(destination), { code: "ENOENT" });
});

test("rejects asset directory redirection away from the generated public folder", () => {
  assert.throws(() =>
    stagingWorkerConfig({ ...base, assets: { ...base.assets, directory: "../../other" } }, env),
  );
});

test("rejects a Worker entrypoint outside the exact Nitro package", () => {
  for (const main of ["../production/server/index.mjs", "/tmp/index.mjs", "other.mjs", ""]) {
    assert.throws(() => stagingWorkerConfig({ ...base, main }, env));
  }
});

test("rejects unreviewed nested asset routing options", () => {
  assert.throws(() =>
    stagingWorkerConfig({ ...base, assets: { ...base.assets, run_worker_first: true } }, env),
  );
});
