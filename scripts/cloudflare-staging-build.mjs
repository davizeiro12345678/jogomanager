import { lstat, readFile, unlink } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { stagingWorkerConfig } from "./cloudflare-staging-config.mjs";

const output = ".cloudflare/staging";
const pointer = ".wrangler/deploy/config.json";
const generated = output + "/server/wrangler.json";
const destination = output + "/server/wrangler.staging.json";

export function stagingBuildEnvironment(env) {
  const config = stagingWorkerConfig(
    { main: "index.mjs", assets: { binding: "ASSETS", directory: "../public" } },
    env,
  );
  const allowed = [
    "PATH",
    "HOME",
    "USERPROFILE",
    "SYSTEMROOT",
    "TEMP",
    "TMP",
    "TMPDIR",
    "VITE_AUTH_TURNSTILE_SITE_KEY",
    "VITE_AUTH_PROVIDER_ALLOWLIST",
    "VITE_PHONE_AUTH_ENABLED",
    "VITE_PHONE_MFA_ENABLED",
  ];
  return {
    ...Object.fromEntries(
      allowed.filter((name) => env[name] !== undefined).map((name) => [name, env[name]]),
    ),
    NODE_ENV: "production",
    CI: "1",
    PFM_CLOUDFLARE_STAGING_BUILD: "1",
    NITRO_PRESET: "cloudflare-module",
    VITE_SUPABASE_URL: config.vars.SUPABASE_URL,
    VITE_SUPABASE_PROJECT_ID: new URL(config.vars.SUPABASE_URL).hostname.split(".")[0],
    VITE_SUPABASE_PUBLISHABLE_KEY: config.vars.SUPABASE_PUBLISHABLE_KEY,
    ...config.vars,
  };
}

async function statIfPresent(file) {
  try {
    return await lstat(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return null;
  }
}

export async function assertFreshStagingBuild(root) {
  for (const name of [".cloudflare", ".wrangler", ".wrangler/deploy"]) {
    const stat = await statIfPresent(path.join(root, name));
    if (stat && !stat.isDirectory()) throw new Error("Unsafe staging build directory: " + name);
  }
  for (const name of [
    ".env",
    ".env.local",
    ".env.production",
    ".env.production.local",
    "wrangler.json",
    "wrangler.jsonc",
    "wrangler.toml",
    pointer,
    output,
  ]) {
    if (await statIfPresent(path.join(root, name))) {
      throw new Error("Use a fresh isolated worktree for staging: " + name);
    }
  }
}

function runNode(root, relative, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(root, relative), ...args], {
      cwd: root,
      env,
      stdio: "inherit",
      windowsHide: true,
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0
        ? resolve()
        : reject(new Error("Staging command failed: " + relative + " (" + code + ")")),
    );
  });
}

async function removeGeneratedPointer(root) {
  const file = path.join(root, pointer);
  if (!(await statIfPresent(file))) return;
  const value = JSON.parse(await readFile(file, "utf8"));
  if (
    typeof value.configPath !== "string" ||
    path.resolve(path.dirname(file), value.configPath) !== path.join(root, generated)
  ) {
    throw new Error("Unexpected Wrangler deployment pointer; left untouched.");
  }
  await unlink(file);
}

async function build(root, input) {
  const env = stagingBuildEnvironment(input);
  await assertFreshStagingBuild(root);
  try {
    await runNode(root, "node_modules/vite/bin/vite.js", ["build"], env);
    const base = JSON.parse(await readFile(path.join(root, generated), "utf8"));
    if (
      base.name !== "jogomanager-web-staging" ||
      base.workers_dev !== false ||
      base.keep_vars !== false ||
      base.preview_urls !== false ||
      base.previews ||
      base.route ||
      (base.routes && base.routes.length !== 0)
    ) {
      throw new Error("Nitro did not generate a private staging Worker.");
    }
    await runNode(root, "scripts/cloudflare-staging-config.mjs", [generated, destination], env);
  } finally {
    // Never leave Nitro's implicit deployment pointer behind, including on failure.
    await removeGeneratedPointer(root);
  }
  console.log("Verified staging package: " + destination + ". No deployment performed.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    await build(fileURLToPath(new URL("../", import.meta.url)), process.env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Staging build failed.");
    process.exitCode = 1;
  }
}
