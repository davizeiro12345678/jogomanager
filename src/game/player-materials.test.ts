import { clothAlbedo } from "./player-morphology";
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import type { Kit } from "./kits";
import { lookFor } from "./player-model";
import { playerMaterials, retainPlayerMaterials } from "./player-materials";
import { shortsPanelNormal } from "./textures/fabric";

it("shares a bounded, non-plastic shorts surface without allocating a map per player", () => {
  const first = shortsPanelNormal(),
    second = shortsPanelNormal();
  expect(first).toBe(second);
  expect(first.image.width).toBe(64);
  expect(first.image.height).toBe(64);
  expect(first.wrapS).toBe(THREE.RepeatWrapping);
  const pixels = first.image.data!;
  expect(pixels.byteLength).toBe(64 * 64 * 4);
  let variation = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const x = (Number(pixels[i]) / 255) * 2 - 1,
      y = (Number(pixels[i + 1]) / 255) * 2 - 1,
      z = (Number(pixels[i + 2]) / 255) * 2 - 1;
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 1);
    expect(z).toBeGreaterThan(0.95);
    if (Math.abs(x) + Math.abs(y) > 0.06) variation++;
  }
  expect(variation).toBeGreaterThan(1000);
});

it("shares a small latex surface between keeper gloves while preserving distinct fabric and skin response", () => {
  const look = lookFor("latex-keeper", "GK");
  const kit: Kit = {
    base: "#ffff00",
    shorts: "#101418",
    socks: "#ffff00",
    detail: "#101418",
    pattern: "solid",
  };
  const first = playerMaterials(look, kit, null, "alta");
  const second = playerMaterials({ ...look, gloveColor: "#ffffff" }, kit, null, "alta");
  const glove = first.glove as THREE.MeshPhysicalMaterial;
  expect(glove.normalMap).toBe((second.glove as THREE.MeshPhysicalMaterial).normalMap);
  expect(glove.normalMap).not.toBe((first.jersey as THREE.MeshPhysicalMaterial).normalMap);
  expect((glove.normalMap as THREE.DataTexture).image.width).toBe(64);
  expect(glove.metalness).toBe(0);
  expect(glove.clearcoat).toBeLessThan(0.3);
  expect((first.boot as THREE.MeshPhysicalMaterial).roughness).toBeLessThan(glove.roughness);
  expect((first.skin as THREE.MeshPhysicalMaterial).clearcoat).toBeLessThan(glove.clearcoat);
});

it("keeps a shared uniform alive through LRU eviction until both rigs release it", () => {
  const look = lookFor("live-uniform", "MF");
  const kit: Kit = {
    base: "#cc2028",
    shorts: "#222222",
    socks: "#222222",
    detail: "#ffffff",
    pattern: "solid",
  };
  const texture = new THREE.Texture();
  const set = playerMaterials(look, kit, texture, "media");
  const dispose = vi.spyOn(set.jersey, "dispose");
  const first = retainPlayerMaterials(set);
  const second = retainPlayerMaterials(set);
  for (let n = 0; n < 110; n++) {
    const alternate = new THREE.Texture();
    playerMaterials(look, kit, alternate, "media");
    alternate.dispose();
  }
  expect(dispose).not.toHaveBeenCalled();
  first();
  expect(dispose).not.toHaveBeenCalled();
  second();
  expect(dispose).toHaveBeenCalledTimes(1);
  second();
  expect(dispose).toHaveBeenCalledTimes(1);
  texture.dispose();
});

it("pairs seeded leather, synthetic and knit detail maps with their physical finish", () => {
  const look = lookFor("boot-finishes", "FW");
  const kit: Kit = {
    base: "#cc2028",
    shorts: "#222222",
    socks: "#222222",
    detail: "#ffffff",
    pattern: "solid",
  };
  const boots = [0, 9, 18].map(
    (seed) =>
      playerMaterials({ ...look, seed }, kit, null, "alta").boot as THREE.MeshPhysicalMaterial,
  );
  const [leather, synthetic, knit] = boots;
  expect(knit!.roughness).toBeGreaterThan(leather!.roughness);
  expect(leather!.roughness).toBeGreaterThan(synthetic!.roughness);
  expect(knit!.clearcoat).toBeLessThan(leather!.clearcoat);
  expect(leather!.clearcoat).toBeLessThan(synthetic!.clearcoat);
  expect(boots.every((boot) => boot.metalness === 0)).toBe(true);
  const set = playerMaterials(look, kit, null, "alta");
  expect((set.jersey as THREE.MeshPhysicalMaterial).sheen).toBeLessThan(0.35);
  expect((set.jerseyPlain as THREE.MeshPhysicalMaterial).sheen).toBe(
    (set.jersey as THREE.MeshPhysicalMaterial).sheen,
  );
});

it("uses stronger fibre relief than skin pores and keeps hair highlights restrained", () => {
  const look = { ...lookFor("material-detail", "MF"), sweat: 0 };
  const kit: Kit = {
    base: "#cc2028",
    shorts: "#222222",
    socks: "#222222",
    detail: "#ffffff",
    pattern: "solid",
  };
  const set = playerMaterials(look, kit, null, "alta");
  const skin = set.skin as THREE.MeshPhysicalMaterial;
  const shirt = set.jersey as THREE.MeshPhysicalMaterial;
  const sleeve = set.jerseyPlain as THREE.MeshPhysicalMaterial;
  const hair = set.hair as THREE.MeshPhysicalMaterial;
  expect(shirt.normalScale.x).toBeGreaterThanOrEqual(0.3);
  expect(sleeve.normalScale.equals(shirt.normalScale)).toBe(true);
  expect(skin.normalScale.x).toBeGreaterThanOrEqual(0.14);
  expect(skin.normalScale.x).toBeLessThan(shirt.normalScale.x);
  expect(hair.normalScale.y).toBeGreaterThanOrEqual(0.23);
  expect(hair.specularIntensity).toBeLessThanOrEqual(0.1);
  expect(shirt.sheen).toBeLessThan(0.35);
});

it("keeps contrasting sleeves distinct when kits share every color and texture", () => {
  const look = lookFor("contrasting-sleeves", "MF");
  const solid: Kit = {
    base: "#ad2030",
    shorts: "#222222",
    socks: "#222222",
    detail: "#ffffff",
    pattern: "solid",
  };
  const sleeves: Kit = { ...solid, pattern: "sleeves" };
  for (const quality of ["baixa", "media", "alta"] as const) {
    const a = playerMaterials(look, solid, null, quality);
    const b = playerMaterials(look, sleeves, null, quality);
    expect(a).not.toBe(b);
    expect((a.jerseyPlain as THREE.MeshStandardMaterial).color.getHexString()).toBe("ad2030");
    expect((b.jerseyPlain as THREE.MeshStandardMaterial).color.getHexString()).toBe(
      clothAlbedo(sleeves.detail).slice(1),
    );
    expect(playerMaterials(look, sleeves, null, quality)).toBe(b);
  }
});

it("keeps knit, leather and synthetic boots distinct even in reduced detail", () => {
  const look = lookFor("reduced-boot-finish", "FW");
  const kit: Kit = {
    base: "#ac2028",
    shorts: "#202020",
    socks: "#202020",
    detail: "#ffffff",
    pattern: "solid",
  };
  for (const quality of ["baixa", "media"] as const) {
    const [leather, synthetic, knit] = [0, 9, 18].map(
      (seed) =>
        playerMaterials({ ...look, seed }, kit, null, quality).boot as THREE.MeshStandardMaterial,
    );
    expect(knit!.roughness).toBeGreaterThan(leather!.roughness);
    expect(leather!.roughness).toBeGreaterThan(synthetic!.roughness);
    expect(
      [leather, synthetic, knit].every((boot) => boot!.metalness === 0 && boot!.normalMap === null),
    ).toBe(true);
  }
});

it("reuses the low-detail kit when ignored weather and field wear steps change", () => {
  const look = lookFor("low-quality-surface", "MF");
  const kit: Kit = {
    base: "#cc2028",
    shorts: "#222222",
    socks: "#222222",
    detail: "#ffffff",
    pattern: "solid",
  };
  const dry = { sweat: 0, dirt: 0, wet: 0 };
  const worn = { sweat: 2, dirt: 2, wet: 1 };
  expect(playerMaterials(look, kit, null, "baixa", worn)).toBe(
    playerMaterials(look, kit, null, "baixa", dry),
  );
  expect(playerMaterials(look, kit, null, "media", worn)).not.toBe(
    playerMaterials(look, kit, null, "media", dry),
  );
});

it("attaches upgraded SSS skin, Kajiya-Kay hair and crease fabric shader keys at high detail", () => {
  const look = lookFor("shader-keys-athlete", "MF");
  const kit: Kit = {
    base: "#cc2028",
    shorts: "#ffffff",
    socks: "#cc2028",
    detail: "#14181f",
    pattern: "hoops",
  };
  const set = playerMaterials(look, kit, null, "alta");
  expect(set.skin.customProgramCacheKey()).toBe("skin-scatter-v17|stands-body");
  expect(set.hair.customProgramCacheKey()).toBe("hair-strands-v4|stands-body");
  // Shirt, shorts, socks and boots differ by a uniform, never by a program key.
  for (const cloth of [set.jerseyPlain, set.shorts, set.socks, set.boot])
    expect(cloth.customProgramCacheKey()).toBe(set.jersey.customProgramCacheKey());
  expect(set.jersey.customProgramCacheKey()).toBe("cloth-metric-folds-v13|stands-body");
});

it("dresses a dry and a soaked athlete with the same programs", () => {
  const kit: Kit = {
    base: "#cc2028",
    shorts: "#222222",
    socks: "#222222",
    detail: "#ffffff",
    pattern: "solid",
  };
  // Three builds another program when one of these leaves or reaches zero.
  const switches = ["clearcoat", "sheen", "iridescence", "transmission", "anisotropy"] as const;
  const programs = (sweat: number, steps?: Parameters<typeof playerMaterials>[4]) =>
    Object.fromEntries(
      Object.entries(
        playerMaterials({ ...lookFor("dry-start", "MF"), sweat }, kit, null, "alta", steps),
      ).map(([part, material]) => [
        part,
        switches.filter((name) => Number((material as THREE.MeshPhysicalMaterial)[name]) > 0),
      ]),
    );
  const dry = programs(0);
  for (const sweat of [0, 1, 2])
    for (const wet of [0, 1]) expect(programs(sweat / 2, { sweat, dirt: 1, wet })).toEqual(dry);
  const { shorts, socks } = playerMaterials(
    { ...lookFor("dry-start", "MF"), sweat: 0 },
    kit,
    null,
    "alta",
  );
  for (const cloth of [shorts, socks] as THREE.MeshPhysicalMaterial[]) {
    expect(cloth.clearcoat).toBeLessThan(0.005);
    expect(cloth.clearcoatRoughness).toBeGreaterThanOrEqual(0.25);
  }
});
