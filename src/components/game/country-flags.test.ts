import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LEAGUES } from "@/game/data/leagues";
import { loadMoreLeagues } from "@/game/data/more-leagues";
import CountryFlagArt from "./CountryFlagArt";
import { COUNTRY_FLAGS } from "./country-flags";
import { DRAWN_HERE } from "./drawn-flags";
import { Flag } from "./Flag";

describe("flags", () => {
  it("has one for every country of the game, and never two letters or a grey field", async () => {
    await loadMoreLeagues();
    const countries = [...new Set(LEAGUES.map((league) => league.country))];
    expect(countries.length).toBeGreaterThan(110);
    expect(countries.filter((name) => !DRAWN_HERE[name] && !COUNTRY_FLAGS[name])).toEqual([]);
    for (const country of countries.filter((name) => !DRAWN_HERE[name])) {
      const art = renderToStaticMarkup(createElement(CountryFlagArt, { country, fallback: "—" }));
      expect(art, country).not.toMatch(/—|NaN|undefined/);
    }
  });

  it("is the one of the country in the lower divisions and state leagues too", () => {
    const draw = (league: string) =>
      renderToStaticMarkup(createElement(Flag, { league, country: "Brasil" })).replace(
        /id="[^"]*"|url\([^)]*\)/g,
        "",
      );
    expect(draw("bra")).toContain("#009b3a");
    for (const league of ["bra3", "y5079a", "x5767"]) expect(draw(league)).toBe(draw("bra"));
  });
});
