import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LEAGUE_LABELS } from "@/lib/league-labels";
import type { LeagueTable, StandingRow } from "@/lib/real-football.functions";

const state = vi.hoisted(() => ({ table: null as unknown }));

vi.mock("@/lib/real-football.functions", () => ({}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    className,
    children,
  }: {
    to: string;
    params?: { slug: string };
    className?: string;
    children: ReactNode;
  }) => createElement("a", { href: to.replace("$slug", params?.slug ?? ""), className }, children),
  getRouteApi: () => ({
    useLoaderData: () => ({
      table: state.table,
      label: { name: "Brasileirão Série A", country: "Brasil" },
    }),
    useParams: () => ({ slug: "brasileirao-serie-a" }),
  }),
}));

import english from "@/i18n/pages/league.en";
import spanish from "@/i18n/pages/league.es";
import { LEAGUE_FAQ, leagueFaq } from "@/lib/league-faq";
import { Injuries, Zones } from "./LeagueExtras";
import { LeaguePage } from "@/pages/tabelas.$slug";
import { TablesIndex } from "@/pages/tabelas.index";

const played = (win: number, draw: number, lose: number) => ({
  played: win + draw + lose,
  win,
  draw,
  lose,
  goals: { for: win * 2 + draw, against: lose * 2 + draw },
});

const row = (rank: number, description: string | null = null): StandingRow => ({
  rank,
  team: { id: rank, name: `Clube ${rank}`, logo: `/logo-${rank}.png` },
  points: 40 - rank * 2,
  goalsDiff: 10 - rank,
  form: "WDLWW",
  description,
  all: played(12 - rank, 4, rank),
  home: played(7, 1, 1),
  away: played(3, 2, rank),
});

const table = (groups: StandingRow[][], extra: Partial<LeagueTable> = {}): LeagueTable => ({
  id: 71,
  slug: "brasileirao-serie-a",
  name: "Serie A",
  country: "Brazil",
  season: 2026,
  logo: "",
  updatedAt: "2026-12-20T12:00:00Z",
  groups,
  injuries: [],
  scorers: [],
  assisters: [],
  ...extra,
});

const render = () => renderToStaticMarkup(createElement(LeaguePage));
const rows = (count: number) => Array.from({ length: count }, (_, at) => row(at + 1));

beforeEach(() => {
  state.table = null;
});

describe("league page", () => {
  it("names every row and column of the standings and keeps them in one scroll box", () => {
    state.table = table([rows(8)]);
    const markup = render();
    expect(markup).toContain("<h1");
    expect(markup).toContain("Classificação · Brasileirão Série A 2026");
    expect(markup).toContain('<caption class="sr-only">Classificação</caption>');
    expect(markup.match(/<th scope="col"/g)).toHaveLength(11);
    expect(markup.match(/<th scope="row"/g)).toHaveLength(8);
    expect(markup).toMatch(/tabindex="0" role="region" aria-label="Classificação"/);
    expect(markup).toContain("SG: saldo de gols");
    expect(markup).toContain("empate");
  });

  it("writes decimals the Portuguese way", () => {
    state.table = table([rows(8)]);
    const words = render().replace(/<[^>]*>/g, " ");
    expect(words).toMatch(/média é de \d+,\d{2} gols/);
    expect(words).not.toMatch(/\d\.\d{2}/);
  });

  it("only offers shortcuts to sections that are on the page", () => {
    for (const data of [table([rows(3)]), table([rows(8)]), table([])]) {
      state.table = data;
      const markup = render();
      const targets = [...markup.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]);
      expect(targets).toContain("faq");
      for (const id of targets) expect(markup).toContain(`id="${id}"`);
    }
  });

  it("tells the groups of a split league apart", () => {
    state.table = table([rows(8), rows(8)]);
    const markup = render();
    expect(markup).toContain('aria-label="Classificação: Grupo 1"');
    expect(markup).toContain('aria-label="Classificação: Grupo 2"');
    expect(markup).toContain("lidera o grupo 1,");
  });

  it("counts one goal, one assist and one match without a plural", () => {
    const one = { name: "Ana", team: "Clube 1", photo: "", age: 20, goals: 1, assists: 1, apps: 1 };
    const first = rows(8).map((r) => ({ ...r, points: 1, all: played(0, 1, 0) }));
    state.table = table([first], { scorers: [one], assisters: [one] } as never);
    const words = render().replace(/<[^>]*>/g, " ");
    expect(words).toContain("Gols: 1");
    expect(words).not.toMatch(/\b1 (gols|jogos|assistências|partidas|pontos)\b/);
  });

  it("never writes an article before the name of a league, nor a number before a plural", () => {
    const scorer = { name: "Ana", team: "Clube 1", goals: 1, assists: 1, apps: 1 };
    const data = table([rows(8)], { scorers: [scorer], assisters: [scorer] } as never);
    for (const { name } of Object.values(LEAGUE_LABELS))
      for (const words of [LEAGUE_FAQ, english.faq, spanish.faq])
        for (const { q, a } of leagueFaq(data, name, words)) {
          expect(`${q} ${a}`).not.toMatch(new RegExp(`(^| )(o|a|do|da|no|na|el|la|the) ${name}`));
          expect(a).not.toMatch(/\d (gols|goals|goles|assist|asist|jogos|matches|partidos)/);
        }
  });

  it("explains a table that has not arrived and offers the others", () => {
    const markup = render();
    expect(markup).toContain("A classificação ainda não chegou");
    expect(markup).toContain('href="/tabelas"');
    expect(markup).not.toContain("<table");
  });

  it("links every other league at a comfortable height, with its country", () => {
    const markup = render();
    const links = [...markup.matchAll(/<a href="\/tabelas\/[^"]+" class="([^"]*)"/g)];
    expect(links).toHaveLength(Object.keys(LEAGUE_LABELS).length - 1);
    expect(links.every(([, classes]) => classes!.includes("min-h-12"))).toBe(true);
    expect(markup).toContain("Inglaterra");
  });
});

describe("tables index", () => {
  it("lists every league page once, under the men's leagues", () => {
    const markup = renderToStaticMarkup(createElement(TablesIndex));
    expect(markup).toContain("Tabelas das principais ligas");
    expect(markup).toContain("Ligas masculinas");
    for (const slug of Object.keys(LEAGUE_LABELS))
      expect(markup.split(`href="/tabelas/${slug}"`)).toHaveLength(2);
  });
});

describe("words of the data source", () => {
  it("says in Portuguese what each place is worth", () => {
    const zones = [
      ["Promotion - Champions League (Group Stage: )", "Vaga: Champions League (fase de grupos)"],
      ["Promotion - Europa League (League phase: )", "Vaga: Europa League (fase de liga)"],
      [
        "Promotion - Copa Libertadores (Qualification: )",
        "Vaga: Copa Libertadores (fase preliminar)",
      ],
      ["Relegation - LaLiga2", "Rebaixamento: LaLiga2"],
      ["Relegation", "Rebaixamento"],
      ["Texto novo", "Texto novo"],
    ] as const;
    const markup = renderToStaticMarkup(
      createElement(Zones, { rows: zones.map(([text], at) => row(at + 1, text)) }),
    );
    const names = [...markup.matchAll(/<dt[^>]*>([^<]*)<\/dt>/g)].map((match) => match[1]);
    expect(names).toEqual(zones.map(([, name]) => name));
  });

  it("translates known absences and keeps the others as they came", () => {
    const markup = renderToStaticMarkup(
      createElement(Injuries, {
        injuries: [
          { player: "Ana", team: "A", type: "Missing Fixture", reason: "Knee Injury" },
          { player: "Bia", team: "B", type: "Questionable", reason: "" },
          { player: "Cris", team: "C", type: "", reason: "Rare reason" },
        ],
      }),
    );
    expect(markup).toContain("A · Lesão no joelho");
    expect(markup).toContain("B · Dúvida");
    expect(markup).toContain("C · Rare reason");
  });
});
