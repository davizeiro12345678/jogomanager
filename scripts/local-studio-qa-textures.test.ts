import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { lookupStudioQaTexture } from "./local-studio-qa-textures";

const root = path.resolve(import.meta.dirname, "../.github/fixtures/studio-ktx2");
const good = "/__l5e/assets-v1/0a1d5e3c-9136-47c1-85ec-8803eaf4916d/grass_rough.ktx2";

test("resolves exact versioned asset URL and verifies SHA-256", () => {
  const bytes = lookupStudioQaTexture(good, root);
  assert.ok(bytes && bytes.length > 50000);
  assert.equal(bytes.readUInt32LE(0), 0x58544bab);
});

test("rejects traversal, unknown assets and non-GET requests", () => {
  assert.equal(lookupStudioQaTexture("/__l5e/assets-v1/../../.env", root), null);
  assert.equal(lookupStudioQaTexture(good.replace("grass_rough", "invented"), root), null);
  assert.equal(lookupStudioQaTexture(good + "/extra", root), null);
  assert.equal(lookupStudioQaTexture("/__l5e/assets-v1/a/b.ktx2", root), null);
  assert.equal(lookupStudioQaTexture(good, root, "POST"), null);
});

test("refuses tampered fixture even when checksum entry exists", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "pfm-qa-ktx2-"));
  try {
    const relative = "0a1d5e3c-9136-47c1-85ec-8803eaf4916d/grass_rough.ktx2";
    mkdirSync(path.join(dir, path.dirname(relative)), { recursive: true });
    const authentic = readFileSync(path.join(root, relative));
    const expected = createHash("sha256").update(authentic).digest("hex");
    writeFileSync(path.join(dir, "SHA256SUMS"), expected + "  " + relative + "\n");
    writeFileSync(path.join(dir, relative), Buffer.from("corrupted data"));
    assert.equal(lookupStudioQaTexture(good, dir), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("all 47 committed versioned texture fixtures resolve with valid checksums", () => {
  const list = readFileSync(path.join(root, "SHA256SUMS"), "utf8").trim().split(/\r?\n/);
  assert.equal(list.length, 47);
  for (const line of list) {
    const relative = line.slice(66);
    assert.ok(lookupStudioQaTexture("/__l5e/assets-v1/" + relative, root), relative);
  }
});

test("Vite middleware serves validated textures on loopback only", async () => {
  const { localStudioQaTextures } = await import("./local-studio-qa-textures");
  const plugin = localStudioQaTextures();
  let middleware: ((req: unknown, res: unknown, next: () => void) => void) | undefined;
  const hook = plugin.configureServer;
  assert.equal(typeof hook, "function");
  (hook as (server: unknown) => void)({
    middlewares: {
      use(fn: typeof middleware) {
        middleware = fn;
      },
    },
  });
  assert.ok(middleware);
  let statusCode = 404;
  let ended: Buffer | undefined;
  const headers = new Map<string, string>();
  const res = {
    get statusCode() {
      return statusCode;
    },
    set statusCode(v: number) {
      statusCode = v;
    },
    setHeader(key: string, value: string) {
      headers.set(key.toLowerCase(), value);
    },
    end(bytes: Buffer) {
      ended = bytes;
    },
  };
  let nextCalls = 0;
  const req = {
    url: good,
    method: "GET",
    socket: { remoteAddress: "198.51.100.22" },
  };
  middleware(req, res, () => nextCalls++);
  assert.equal(nextCalls, 1);
  assert.equal(statusCode, 404);
  assert.equal(ended, undefined);
  req.socket.remoteAddress = "127.0.0.1";
  middleware(req, res, () => nextCalls++);
  assert.equal(nextCalls, 1);
  assert.equal(statusCode, 200);
  assert.ok(ended && ended.length > 50000);
  assert.equal(headers.get("content-type"), "image/ktx2");
});
