import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { MOW_PATTERNS } from "@/components/game/stadium/textures/grass";

it("ships complete, correctly tagged and bounded match material mip chains", () => {
  const maps: Array<[name: string, width: number, height: number, color: boolean]> = [
    ...MOW_PATTERNS.map((name): [string, number, number, boolean] => [
      "pitch-" + name,
      1024,
      1024,
      true,
    ]),
    ["turf-normal", 1024, 1024, false],
    ["turf-rough", 512, 512, false],
    ["concrete-albedo", 512, 512, true],
    ["concrete-normal", 512, 512, false],
    ["concrete-rough", 512, 512, false],
    ["fabric-normal", 512, 512, false],
    ["fabric-rough", 512, 512, false],
    ["skin-normal", 512, 512, false],
    ["hair-normal", 512, 512, false],
    ["ball-albedo", 1024, 512, true],
    ["ball-rough", 1024, 512, false],
    ["ball-relief", 1024, 512, false],
  ];
  const headers = readFileSync(new URL("../../../public/_headers", import.meta.url), "utf8");
  expect(headers).toContain("/textures/match-v2/*");
  let compressedBytes = 0;
  let smallestPitch = Infinity;
  for (const [name, width, height, color] of maps) {
    const url = new URL("../../../public/textures/match-v2/" + name + ".ktx2", import.meta.url);
    const data = readFileSync(url);
    expect(data.subarray(0, 12).toString("hex"), name).toBe("ab4b5458203230bb0d0a1a0a");
    expect(data.readUInt32LE(12), name).toBe(0);
    expect(data.readUInt32LE(20), name).toBe(width);
    expect(data.readUInt32LE(24), name).toBe(height);
    expect(data.readUInt32LE(40), name).toBe(Math.log2(width) + 1);
    expect([1, 2], name).toContain(data.readUInt32LE(44));
    const dfd = data.readUInt32LE(48);
    expect(data[dfd + 13], name).toBe(color ? 1 : 0);
    expect(data[dfd + 14], name).toBe(color ? 2 : 1);
    expect(data.length, name).toBeLessThan(width * height * 2);
    if (name.startsWith("pitch-")) smallestPitch = Math.min(smallestPitch, data.length);
    compressedBytes += data.length;
  }
  expect(compressedBytes).toBeLessThan(4 * 1024 * 1024);
  expect(smallestPitch).toBeGreaterThan(0);
});
