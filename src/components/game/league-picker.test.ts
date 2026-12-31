import { describe, expect, it, vi } from "vitest";

vi.mock("react", async (original) =>
  (await import("./mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));

import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { LEAGUES } from "@/game/data/leagues";
import { leagueOptionGroups } from "@/lib/league-options";
import { LeagueField } from "./creation-parts";
import { leaguesByCountry } from "./league-picker";
import { mount } from "./mounted.testing";

describe("the leagues of the world, by country and division", () => {
  const countries = leaguesByCountry(LEAGUES, "pt-BR");
  const ids = (list: typeof countries) =>
    list.flatMap(({ groups }) => groups.flatMap(({ leagues }) => leagues.map(({ id }) => id)));

  it("offers the same leagues as the single list, each one once", () => {
    const all = leagueOptionGroups(LEAGUES, "pt-BR").flatMap(({ leagues }) => leagues);
    expect(ids(countries).sort()).toEqual(all.map(({ id }) => id).sort());
  });

  it("starts with Brazil and goes down from the first division", () => {
    const [brazil] = countries;
    expect(brazil!.label).toBe("Brasil");
    expect(brazil!.groups.slice(0, 4).map(({ label }) => label)).toEqual([
      "1ª divisão",
      "2ª divisão",
      "3ª divisão",
      "4ª divisão",
    ]);
    expect(brazil!.groups[0]!.leagues.map(({ id }) => id)).toEqual(["bra"]);
  });

  it("orders the groups of a division, and says other leagues only beside a division", () => {
    const labels = (name: string) => countries.find(({ label }) => label === name)!.groups;
    const third = labels("Itália").find(({ label }) => label === "3ª divisão")!;
    expect(third.leagues.map(({ label }) => label)).toEqual([
      "Serie C Grupo A",
      "Serie C Grupo B",
      "Serie C Grupo C",
    ]);
    expect(labels("Brasil").at(-1)!.label).toBe("Outras ligas");
    expect(labels("Andorra").map(({ label }) => label)).toEqual(["Ligas"]);
  });

  it("never lists a country twice, however the catalogue spells it", () => {
    const names = countries.map(({ label }) => label);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("the two lists on the page", () => {
  const show = (value: string, leagues: readonly (typeof LEAGUES)[number][] = LEAGUES) => {
    const picked = vi.fn();
    const draw = mount(LeagueField, { label: "Liga", leagues, value, onValueChange: picked });
    const selects = () => draw().filter((node) => node.type === NativeSelect);
    const choose = (at: number, next: string) =>
      (selects()[at]!.props["onChange"] as (event: object) => void)({ target: { value: next } });
    return { draw, selects, choose, picked };
  };

  it("opens on the country of the league and goes to the first division of another", () => {
    const { selects, choose, picked } = show("bra2");
    expect(selects().map((node) => node.props["value"])).toEqual(["brasil", "bra2"]);
    choose(0, "inglaterra");
    expect(picked).toHaveBeenCalledWith("eng");
    choose(1, "bra");
    expect(picked).toHaveBeenLastCalledWith("bra");
  });

  it("does not ask for the country when there is only one", () => {
    const { draw, selects } = show(
      "bra",
      LEAGUES.filter(({ country }) => country === "Brasil"),
    );
    expect(draw().filter((node) => node.type === Field)).toHaveLength(1);
    expect(selects()).toHaveLength(1);
  });

  it("keeps a league that is no longer offered as the current one", () => {
    expect(show("antiga").selects()[1]!.props["value"]).toBe("antiga");
  });
});
