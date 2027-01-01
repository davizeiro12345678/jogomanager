import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { eraseSandboxLeftovers } from "@/features/sandbox/erase";
import { fastForward } from "@/features/sandbox/fast-forward";
import { LeaguePanel } from "@/features/sandbox/LeaguePanel";
import type { PanelProps } from "@/features/sandbox/panel";
import { SquadPanel } from "@/features/sandbox/SquadPanel";
import { TimePanel } from "@/features/sandbox/TimePanel";
import { leaguesByCountry } from "@/components/game/league-picker";
import { LEAGUES } from "@/game/data/leagues";
import { autoSeason } from "@/game/autoplay";
import { initCareer } from "@/game/career";
import { leagueClubIds } from "@/game/league-clubs";
import { swapClubs } from "@/game/sandbox";
import type { CareerState } from "@/game/types";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";
import pt from "@/i18n/pages/sandbox";
import en from "@/i18n/pages/sandbox.en";
import es from "@/i18n/pages/sandbox.es";
import { registerPageMessages } from "@/i18n/page-messages";

const state = vi.hoisted(() => ({
  career: null as unknown,
  settling: null as unknown,
  status: "ready",
  sync: "local",
  isLoading: false,
  saving: false,
}));
const gallery = vi.hoisted(() => ({ del: vi.fn(() => Promise.resolve()) }));
const leagues = vi.hoisted(() => ({ state: "ready", retry: () => undefined }));
const slot = vi.hoisted(() => ({ free: true }));

vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({ ...state, update: () => true, reset: () => Promise.resolve({ ok: true }) }),
}));
vi.mock("@/hooks/useMoreLeagues", () => ({ useMoreLeagues: () => leagues }));
vi.mock("@/lib/career-slot", async (original) => ({
  ...(await original<object>()),
  isSandboxSlot: () => slot.free,
}));
vi.mock("idb-keyval", async (original) => ({ ...(await original<object>()), ...gallery }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) =>
    createElement("a", { href: to }, children),
}));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));

import { SandboxPage } from "./sandbox";

registerPageMessages("sandbox", "en", en);
registerPageMessages("sandbox", "es", es);

const show = (node: ReactNode, lang: Lang = "pt-BR") =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      node,
    ),
  );
const page = (lang?: Lang) => show(createElement(SandboxPage), lang);

const AT = 1_800_000_000_000;
let career: CareerState;
beforeEach(() => {
  career = { ...initCareer("bra", "fla", "Ana"), sandbox: { v: 1, rival: 0, safe: true } };
  slot.free = true;
  leagues.state = "ready";
  Object.assign(state, { career, settling: null, status: "ready", isLoading: false });
  Object.assign(state, { saving: false, sync: "local" });
});

describe("the free-play page", () => {
  it.each([
    ["pt-BR", pt.pt],
    ["en", en],
    ["es", es],
  ] as const)("says what it is before it opens, and never drops a word, in %s", (lang, words) => {
    slot.free = false;
    const door = page(lang);
    for (const said of [words.safeNote, words.noAwards, words.deviceOnly, words.enter])
      expect(door).toContain(said.replace(/'/g, "&#x27;"));
    // Nothing of the normal career can be changed from here.
    expect(door).not.toContain("<select");
    slot.free = true;
    const panel = page(lang);
    for (const said of [words.rival, words.safe, words.capacity, words.staff_medico, words.leave])
      expect(panel).toContain(said.replace(/'/g, "&#x27;"));
    state.career = null;
    state.status = "empty";
    const creation = page(lang);
    expect(creation).toContain(words.create);
    for (const shown of [door, panel, creation]) {
      expect(shown).not.toMatch(/undefined|NaN|\{\w+\}/);
      expect(shown.match(/<h1/g)).toHaveLength(1);
    }
  });

  it("offers any league to a new free play", () => {
    Object.assign(state, { career: null, status: "empty" });
    // The country is chosen first, so every league has to be behind one of the countries shown.
    const countries = leaguesByCountry(LEAGUES, "pt-BR");
    const reachable = countries.flatMap(({ groups }) => groups.flatMap((group) => group.leagues));
    expect(new Set(reachable.map(({ id }) => id)).size).toBe(LEAGUES.length);
    expect(LEAGUES.length).toBeGreaterThanOrEqual(300);
    const shown = page();
    for (const { key } of countries) expect(shown).toContain(`<option value="${key}"`);
    for (const waiting of ["loading", "failed"]) {
      leagues.state = waiting;
      expect(page()).not.toContain("<option");
      expect(page()).toContain(waiting === "failed" ? 'role="alert"' : 'aria-busy="true"');
    }
  });

  it("stays on screen, waiting, while a change is saved", () => {
    Object.assign(state, { career: null, settling: career });
    expect(page()).toContain('aria-disabled="true"');
    expect(page()).toContain(pt.pt.moneyTitle);
  });
});

const panel = (over: Partial<PanelProps> = {}): PanelProps => ({
  career,
  text: pt.pt,
  locked: false,
  change: () => true,
  ...over,
});

describe("the other tabs", () => {
  it("lists the squad with its actions, and a squad to bring from", () => {
    const shown = show(createElement(SquadPanel, panel()));
    const own = Object.values(career.players).length;
    expect(shown).toContain(`Seu elenco: ${own} jogadores`);
    expect(shown.match(/aria-label="Editar: /g)).toHaveLength(own);
    expect(shown.match(/aria-label="Trazer: /g)!.length).toBeGreaterThan(10);
    expect(shown).not.toMatch(/undefined|NaN|\{\w+\}/);
  });

  it("tells when a change of league counts, and what is waiting", () => {
    expect(show(createElement(LeaguePanel, panel()))).toContain(pt.pt.swapNow);
    const started = autoSeason(career, 1, AT).state;
    const waiting = swapClubs(started, "pal", leagueClubIds(started, "bra2")[0]!);
    const shown = show(createElement(LeaguePanel, panel({ career: waiting })));
    expect(shown).toContain(pt.pt.swapLater);
    expect(shown).toContain(pt.pt.waiting);
    expect(shown).toContain("Palmeiras");
  });

  it("offers to stop while seasons are played", () => {
    const calls = { onGo: vi.fn(), onStop: vi.fn(), onRemove: vi.fn() };
    const time = (running: number | null) =>
      show(createElement(TimePanel, { ...panel(), ...calls, stopping: false, running }));
    expect(time(null)).toContain(pt.pt.go);
    expect(time(null)).not.toContain(pt.pt.stop);
    expect(time(3)).toContain("Simulando a temporada 3");
    expect(time(3)).toContain(pt.pt.stop);
  });
});

describe("fast forward", () => {
  const play = async (from: CareerState, weeks: number) => autoSeason(from, weeks, AT);
  const run = (target: { season: number; round: number }, stopped = () => false) => {
    const seasons: number[] = [];
    const calls = { onSeason: (n: number) => void seasons.push(n), stopped };
    return fastForward(career, target, play, calls).then((end) => ({ end, seasons }));
  };

  it("arrives at the round and season asked for", async () => {
    const { end, seasons } = await run({ season: 2, round: 5 });
    expect(end).toMatchObject({ season: 2, round: 5, sandbox: career.sandbox });
    expect(seasons).toEqual([1, 2]);
  }, 30_000);

  it("keeps the last whole season when it is stopped", async () => {
    let asked = 0;
    const { end } = await run({ season: 4, round: 1 }, () => ++asked > 1);
    expect(end).toMatchObject({ season: 2, round: 1 });
  }, 30_000);

  it("does nothing for a moment that has passed", async () => {
    expect((await run({ season: 1, round: 1 })).end).toBe(career);
  });
});

it("erases what free play left on the device, and only that", async () => {
  const kept = {
    "manager3d.custom.v1": "normal",
    "manager3d.custom.v1::fla-1": "another career",
    "manager3d.world.active": "fla-1",
    "manager3d.replays": "normal",
  };
  const store = new Map(
    Object.entries({
      ...kept,
      "manager3d.custom.v1::pal-9": "x",
      "manager3d.myclub.v1::pal-9.damaged": "x",
      "manager3d.world.active.sandbox": "pal-9",
      "manager3d.replays.sandbox": "x",
    }),
  );
  // Object.keys(localStorage) reads the stored names.
  const storage = new Proxy(
    { removeItem: (key: string) => store.delete(key) },
    {
      ownKeys: () => [...store.keys(), "removeItem"],
      getOwnPropertyDescriptor: (_, key) => ({
        configurable: true,
        enumerable: key !== "removeItem",
        value: store.get(key as string),
        writable: true,
      }),
    },
  );
  vi.stubGlobal("window", { localStorage: storage });
  try {
    await eraseSandboxLeftovers("pal-9");
  } finally {
    vi.unstubAllGlobals();
  }
  expect(Object.fromEntries(store)).toEqual(kept);
  expect(gallery.del.mock.calls).toEqual([["manager3d.replays.v3.sandbox"]]);
});
