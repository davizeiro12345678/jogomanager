import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

import { STORE_PACKS } from "./store-catalog";

const PACK_CONTENTS = new URL(
  "../../drizzle/migrations/0091_packs_deliver_the_guide.sql",
  import.meta.url,
);

describe("store coin packs", () => {
  it("gives more coins per real as the coin pack gets bigger", () => {
    // The starter bundle is a one-time welcome offer, outside the regular ladder.
    const coinPacks = STORE_PACKS.filter(
      (p) => p.kind === "coins" && p.key !== "starter_bundle",
    ).sort((a, b) => a.priceCents - b.priceCents);
    expect(coinPacks.map((p) => p.coins)).toEqual([250, 600, 2000, 4800]);
    for (let i = 1; i < coinPacks.length; i++) {
      const prev = coinPacks[i - 1]!;
      const cur = coinPacks[i]!;
      expect(cur.coins / cur.priceCents).toBeGreaterThan(prev.coins / prev.priceCents);
    }
  });

  it("lists no visual pack while the game does not apply the looks", () => {
    expect(STORE_PACKS.filter((p) => p.kind === "cosmetic")).toEqual([]);
    expect(JSON.stringify(STORE_PACKS)).not.toMatch(/tema dourado|cosmético|comemoraç|gramado/i);
  });

  it("promises what the shop's table delivers", async () => {
    const sql = await readFile(PACK_CONTENTS, "utf8");
    // Each row: key, name, description, the three old amounts, the three new ones.
    const rows = [...sql.matchAll(/^ {2}\('(\w+)', '[^']+', '([^']+)', ([\d, ]+)\),?$/gm)];
    expect(rows.map((row) => row[1])).toEqual([
      "coins_starter",
      "coins_small",
      "coins_medium",
      "coins_large",
      "scout_pack",
      "training_pack",
    ]);
    for (const [, key, saved = "", amounts = ""] of rows) {
      const [coins = 0, reports = 0, boosts = 0] = amounts.split(", ").map(Number).slice(3);
      const pack = STORE_PACKS.find((p) => p.key === key)!;
      expect(pack.coins, key).toBe(coins);
      for (const text of [pack.description, saved]) {
        const said = (unit: string) =>
          Number(text.match(new RegExp(`([\\d.]+) ${unit}`))?.[1]?.replace(".", "") ?? 0);
        expect([said("moeda"), said("relatório"), said("impulso")], `${key}: ${text}`).toEqual([
          coins,
          reports,
          boosts,
        ]);
      }
    }
  });

  it("charges the annual pass as 10 months of the monthly pass", () => {
    const monthly = STORE_PACKS.find((p) => p.key === "season_pass")!;
    const annual = STORE_PACKS.find((p) => p.key === "season_pass_annual")!;
    expect(annual.recurring).toBe("year");
    expect(annual.priceCents).toBe(monthly.priceCents * 10);
  });
});
