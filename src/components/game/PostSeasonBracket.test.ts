import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { advanceRound, initCareer } from "@/game/career";
import { groupCareer } from "@/game/competition-postseason";
import { seasonTables } from "@/game/competition-season";
import { CLUBS } from "@/game/data/leagues";
import { SERIE_D_IDS } from "@/game/data/serie-d";
import { leagueClubIds } from "@/game/league-clubs";
import { computeTable, nextFixture } from "@/game/season";
import type { CareerState } from "@/game/types";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";
import { LeagueStandings } from "./LeagueStandings";

const start = () => initCareer("y5079k", leagueClubIds({} as CareerState, "y5079k")[0]!, "Teste");
const win = (state: CareerState) => {
  const home = nextFixture(state)!.home === state.clubId;
  const score = home ? { hg: 3, ag: 0 } : { hg: 0, ag: 3 };
  return advanceRound({ ...state, pressure: 0 }, score, [], "Liga", 0);
};
function draw(career: CareerState, lang: Lang = "pt-BR") {
  return renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => {}, t: (key: string) => key } as never },
      createElement(LeagueStandings, { career, table: computeTable(career) }),
    ),
  );
}

describe("Série D na tela da liga", () => {
  it("oferece os 16 grupos e marca o do jogador", () => {
    const html = draw(start());
    expect(html.match(/<option value="y5079/g)).toHaveLength(16);
    expect(html).toContain("Grupo A11, o seu");
    expect(html).toContain("Mata-mata");
    expect(draw(start(), "en")).toContain("Group A11, yours");
    expect(draw(start(), "es")).toContain("Eliminatorias");
    const league = initCareer("bra", "fla", "Teste");
    expect(draw(league)).not.toContain("Mata-mata</button>");
  });

  it("mostra cada grupo na rodada de hoje e termina igual ao fechamento", () => {
    let state = start();
    for (let i = 0; i < 4; i++) state = win(state);
    const now = computeTable(groupCareer(state, "y5079a"));
    expect(now.every((row) => row.p === 4)).toBe(true);
    const closed = { ...state, round: 11 };
    const tables = seasonTables(closed, computeTable(closed));
    for (const id of SERIE_D_IDS.filter((id) => id !== state.leagueId))
      expect(computeTable(groupCareer(closed, id)), id).toEqual(tables[id]);
  });

  it("abre na chave quando o mata-mata está em andamento, com o seu jogo em primeiro", () => {
    let state = start();
    for (let i = 0; i < 11; i++) state = win(state);
    const html = draw(state);
    expect(html).toContain("Fase de 64 clubes");
    expect(html.match(/class="fixture"/g)).toHaveLength(32);
    const first = html.slice(html.indexOf('class="fixture"'));
    expect(first).toMatch(/^class="fixture" data-mine/);
    expect(first.slice(0, 4000)).toContain(CLUBS[state.clubId]!.name);
    expect(html).toContain("Ida 0–3.");
  });
});
