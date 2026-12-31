import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ASSET_MANIFEST } from "./asset-manifest";

const PUBLIC_ROOT = path.resolve(import.meta.dirname, "../../../public");

describe("ASSET_MANIFEST runtime contract", () => {
  it("contains zero legacy /__l5e/assets-v1/ references", () => {
    for (const entry of ASSET_MANIFEST) {
      expect(entry.uri).not.toContain("/__l5e/assets-v1/");
    }
  });

  it("maps every public texture asset to an existing local file with exact byte size", () => {
    const textureFiles = ASSET_MANIFEST.filter((entry) => entry.uri.startsWith("/textures/"));
    expect(textureFiles.length).toBeGreaterThanOrEqual(4);
    for (const entry of textureFiles) {
      const diskPath = path.join(PUBLIC_ROOT, entry.uri.replace(/^\//, ""));
      expect(existsSync(diskPath), `Missing public texture: ${entry.uri}`).toBe(true);
      expect(entry.bytes).toBe(statSync(diskPath).size);
    }
  });
});
