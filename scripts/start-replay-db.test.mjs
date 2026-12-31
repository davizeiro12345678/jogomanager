import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

function run(mode) {
  const dir = mkdtempSync(path.join(tmpdir(), "replay-mirror-"));
  writeFileSync(
    path.join(dir, "supabase"),
    `#!/usr/bin/env bash
registry="$SUPABASE_INTERNAL_IMAGE_REGISTRY"
printf '%s\\n' "$registry" >> "$REPLAY_CALLS"
function pull_eof() {
  printf 'failed to pull docker image: Error response from daemon: failed to do request: Head "https://%s/v2/supabase/postgres/manifests/17.6.1.079": EOF\\n' "$1"
  echo 'Try rerunning the command with --debug to troubleshoot the error.'
}
case "$REPLAY_MODE" in
  success) exit 0 ;;
  fallback) if [[ "$registry" == public.ecr.aws ]]; then exit 0; fi ;;
  failure) echo 'database health check failed'; exit 17 ;;
  permission) echo 'failed to pull docker image: Error response from daemon: access denied'; exit 18 ;;
  stale-rate-limit)
    echo 'failed to pull docker image: toomanyrequests'
    echo 'database health check failed'
    exit 17
    ;;
  stale-transport)
    pull_eof "$registry"
    echo 'ERROR: migration SQL command failed with an unexpected EOF'
    exit 19
    ;;
  other-registry)
    pull_eof unrelated.example
    exit 20
    ;;
  transport)
    if [[ "$(wc -l < "$REPLAY_CALLS")" -gt 1 ]]; then exit 0; fi
    pull_eof "$registry"
    exit 21
    ;;
  persistent-transport)
    pull_eof "$registry"
    exit 21
    ;;
esac
echo 'failed to pull docker image: toomanyrequests'
exit 9
`,
    { mode: 0o755 },
  );
  const envFile = path.join(dir, "env");
  const callsFile = path.join(dir, "calls");
  writeFileSync(envFile, "");
  writeFileSync(path.join(dir, "sleep"), "#!/usr/bin/env bash\nexit 0\n", { mode: 0o755 });
  try {
    const result = spawnSync("bash", ["scripts/start-replay-db.sh"], {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH}`,
        GITHUB_ENV: envFile,
        REPLAY_CALLS: callsFile,
        REPLAY_MODE: mode,
      },
    });
    return {
      status: result.status,
      calls: readFileSync(callsFile, "utf8").trim().split("\n"),
      persisted: readFileSync(envFile, "utf8"),
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
test("keeps the successful official registry for the subsequent reset", () => {
  const result = run("success");
  assert.equal(result.status, 0);
  assert.deepEqual(result.calls, ["ghcr.io"]);
  assert.equal(result.persisted, "SUPABASE_INTERNAL_IMAGE_REGISTRY=ghcr.io\n");
});
test("uses the next official mirror only after a registry rate limit", () => {
  const result = run("fallback");
  assert.equal(result.status, 0);
  assert.deepEqual(result.calls, ["ghcr.io", "public.ecr.aws"]);
  assert.equal(result.persisted, "SUPABASE_INTERNAL_IMAGE_REGISTRY=public.ecr.aws\n");
});
test("does not hide database or health failures with retries", () => {
  const result = run("failure");
  assert.equal(result.status, 17);
  assert.deepEqual(result.calls, ["ghcr.io"]);
  assert.equal(result.persisted, "");
});
test("fails when all official registries are rate limited", () => {
  const result = run("exhausted");
  assert.equal(result.status, 9);
  assert.deepEqual(result.calls, ["ghcr.io", "public.ecr.aws", "docker.io"]);
  assert.equal(result.persisted, "");
});
test("retries a terminal Docker registry EOF once on the same registry", () => {
  const result = run("transport");
  assert.equal(result.status, 0);
  assert.deepEqual(result.calls, ["ghcr.io", "ghcr.io"]);
  assert.equal(result.persisted, "SUPABASE_INTERNAL_IMAGE_REGISTRY=ghcr.io\n");
});
test("fails a repeated Docker registry EOF without switching mirrors", () => {
  const result = run("persistent-transport");
  assert.equal(result.status, 21);
  assert.deepEqual(result.calls, ["ghcr.io", "ghcr.io"]);
  assert.equal(result.persisted, "");
});
for (const [mode, status] of [
  ["permission", 18],
  ["stale-rate-limit", 17],
  ["stale-transport", 19],
  ["other-registry", 20],
]) {
  test(`fails ${mode} without retry or mirror fallback`, () => {
    const result = run(mode);
    assert.equal(result.status, status);
    assert.deepEqual(result.calls, ["ghcr.io"]);
    assert.equal(result.persisted, "");
  });
}
