import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { stagingBuildEnvironment, assertFreshStagingBuild } from "./cloudflare-staging-build.mjs";

const fixture = {
  VITE_SUPABASE_URL: "https://skycnsjbcqmsaejaairl.supabase.co",
  VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
  VITE_PAYMENTS_CLIENT_TOKEN: "pk_test_fixture",
};

test("staging build environment does not inherit secrets or production output flags", () => {
  const env = stagingBuildEnvironment({
    ...fixture,
    STRIPE_LIVE_API_KEY: "not-for-build",
    CLOUDFLARE_API_TOKEN: "not-for-build",
    SUPABASE_SERVICE_ROLE_KEY: "not-for-build",
    PFM_CLOUDFLARE_BUILD: "1",
    NODE_OPTIONS: "--require unexpected",
  });
  assert.equal(env.PFM_CLOUDFLARE_STAGING_BUILD, "1");
  assert.equal(env.NODE_ENV, "production");
  assert.equal(env.SUPABASE_URL, fixture.VITE_SUPABASE_URL);
  for (const name of [
    "STRIPE_LIVE_API_KEY",
    "CLOUDFLARE_API_TOKEN",
    "SUPABASE_SERVICE_ROLE_KEY",
    "PFM_CLOUDFLARE_BUILD",
    "NODE_OPTIONS",
  ]) {
    assert.equal(Object.hasOwn(env, name), false);
  }
});

test("rejects production project, live payments and mismatched runtime env before build", () => {
  assert.throws(() =>
    stagingBuildEnvironment({
      ...fixture,
      VITE_SUPABASE_URL: "https://lguqnwvsfeefxamzeyos.supabase.co",
    }),
  );
  assert.throws(() =>
    stagingBuildEnvironment({ ...fixture, VITE_PAYMENTS_CLIENT_TOKEN: "pk_live_fixture" }),
  );
  assert.throws(() =>
    stagingBuildEnvironment({ ...fixture, SUPABASE_PUBLISHABLE_KEY: "sb_publishable_other" }),
  );
});

test("requires fresh output and rejects dotenv or existing Wrangler deployment pointer", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "jm-stage-build-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await assertFreshStagingBuild(root);
  await writeFile(path.join(root, ".env.production"), "");
  await assert.rejects(assertFreshStagingBuild(root), /\.env\.production/);
  await rm(path.join(root, ".env.production"));
  await mkdir(path.join(root, ".wrangler/deploy"), { recursive: true });
  await writeFile(path.join(root, ".wrangler/deploy/config.json"), "{}");
  await assert.rejects(assertFreshStagingBuild(root), /\.wrangler\/deploy\/config\.json/);
  await rm(path.join(root, ".wrangler/deploy/config.json"));
  await mkdir(path.join(root, ".cloudflare/staging"), { recursive: true });
  await assert.rejects(assertFreshStagingBuild(root), /\.cloudflare\/staging/);
});
