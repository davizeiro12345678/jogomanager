import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

/**
 * Use only the committed, checksummed 3D QA fixtures in isolated local previews.
 * Never use this plugin for production or expose these URLs to remote clients.
 */
export function lookupStudioQaTexture(
  requestUrl: string,
  root: string,
  method = "GET",
): Buffer | null {
  if (method !== "GET") return null;
  const pathname = requestUrl.split("?")[0] ?? "";
  const match =
    /^\/__l5e\/assets-v1\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([a-z0-9_-]+\.ktx2)$/.exec(
      pathname,
    );
  if (!match) return null;
  const relative = [match[1], match[2]].join("/");
  try {
    const expected = readFileSync(path.join(root, "SHA256SUMS"), "utf8")
      .split(/\r?\n/)
      .find((line) => line.slice(66) === relative && /^[a-f0-9]{64}[ ]{2}/.test(line))
      ?.slice(0, 64);
    if (!expected) return null;
    const bytes = readFileSync(path.join(root, match[1]!, match[2]!));
    if (bytes.length < 16 || bytes.readUInt32LE(0) !== 0x58544bab) return null;
    const actual = createHash("sha256").update(bytes).digest("hex");
    return actual === expected ? bytes : null;
  } catch {
    return null;
  }
}

export function localStudioQaTextures(): Plugin {
  const root = path.resolve(import.meta.dirname, "../.github/fixtures/studio-ktx2");
  return {
    name: "pfm-local-studio-qa-textures",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith("/__l5e/assets-v1/")) return next();
        const ip = req.socket.remoteAddress;
        if (ip !== "127.0.0.1" && ip !== "::1" && ip !== "::ffff:127.0.0.1") return next();
        const bytes = lookupStudioQaTexture(req.url, root, req.method);
        if (!bytes) return next();
        res.statusCode = 200;
        res.setHeader("Content-Type", "image/ktx2");
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-PFM-QA-Fixture", "verified-sha256");
        res.end(bytes);
      });
    },
  };
}
