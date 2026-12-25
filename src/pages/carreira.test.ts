import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import type { CareerState } from "@/game/types";
import { I18nContext } from "@/i18n/context";
import type { CareerHydrationStatus } from "@/lib/career-hydration";

const page = vi.hoisted(() => ({
  hook: {
    career: null as unknown,
    settling: null as unknown,
    saving: false,
    isLoading: false,
    status: "ready" as string,
  },
  update: vi.fn((_next: unknown) => true),
  retry: vi.fn(),
  playWeek: vi.fn(),
  track: vi.fn(),
  // What the panels of the last drawing received.
  week: null as null | { busy: boolean; error: string; onRun: (action: string) => Promise<void> },
  desk: null as null | { busy: boolean; onCommit: (next: unknown) => void },
  story: null as null | { update: (next: unknown) => boolean },
  scene: null as null | { scene: string; onEffect?: (effect: unknown) => void },
  slots: [] as unknown[],
  slot: 0,
}));

// There is no browser here: the page's own state is kept between drawings, in
// the order the page asks for it, so a press can be followed by a new drawing.
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  const slot = <T>(first: () => T) => {
    const at = page.slot++;
    if (!(at in page.slots)) page.slots[at] = first();
    return at;
  };
  return {
    ...react,
    useEffect: () => undefined,
    useRef: (first: unknown) => page.slots[slot(() => ({ current: first }))],
    useState: (first: unknown) => {
      const at = slot(() => (typeof first === "function" ? first() : first));
      const set = (next: unknown) => {
        page.slots[at] = typeof next === "function" ? next(page.slots[at]) : next;
      };
      return [page.slots[at], set];
    },
  };
});
vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({ ...page.hook, update: page.update, retry: page.retry }),
}));
vi.mock("@/game/season-mode", () => ({ coachWeekAsync: page.playWeek }));
vi.mock("@/lib/analytics", () => ({ track: page.track }));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));
vi.mock("@/components/game/screen-kit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/game/screen-kit")>()),
  NoCareer: () => createElement("p", null, "nenhuma carreira"),
}));
vi.mock("@/components/game/Cutscene", () => ({
  Cutscene: (props: NonNullable<typeof page.scene>) => ((page.scene = props), null),
}));
vi.mock("@/components/game/CareerWorldPanel", () => ({
  CareerWorldPanel: (props: NonNullable<typeof page.story>) => ((page.story = props), null),
}));
vi.mock("@/components/game/coach/CoachDecisionDesk", () => ({
  CoachDecisionDesk: (props: NonNullable<typeof page.desk>) => ((page.desk = props), null),
}));
vi.mock("@/components/game/coach/CoachWeekPlanner", () => ({
  CoachWeekPlanner: (props: NonNullable<typeof page.week>) => ((page.week = props), null),
}));
vi.mock("@/components/game/coach/CoachClubOverview", () => ({ CoachClubOverview: () => null }));
vi.mock("@/components/game/coach/CoachLeagueTable", () => ({ CoachLeagueTable: () => null }));
vi.mock("@/components/game/coach/CoachResults", () => ({ CoachResults: () => null }));

import { CUTSCENES } from "@/content/cutscenes";
import { CoachCareerPage } from "./carreira";

const career = initCareer("bra", "fla", "Marina Duarte");
const played: CareerState = { ...career, round: career.round + 1 };
const scene = Object.keys(CUTSCENES)[0]!;
const RETRY = "Tentar de novo";

/** Draws the page twice: what it sets while drawing shows in the second one. */
function draw() {
  let html = "";
  for (let i = 0; i < 2; i++) {
    page.slot = 0;
    page.scene = null;
    html = renderToStaticMarkup(
      createElement(
        I18nContext.Provider,
        { value: { lang: "pt-BR", setLang: () => undefined, t: (key) => key, dir: "ltr" } },
        createElement(CoachCareerPage),
      ),
    );
  }
  return html;
}

const see = (status: CareerHydrationStatus) => {
  page.hook.status = status;
  page.hook.isLoading = status === "loading";
  return draw();
};

beforeEach(() => {
  vi.clearAllMocks();
  page.slots = [];
  page.hook.career = career;
  page.hook.settling = null;
  page.hook.saving = false;
  page.update.mockReturnValue(true);
  page.playWeek.mockResolvedValue({ state: played, scene });
});

describe("manager career while the account does not answer", () => {
  it("holds every control and offers to try again", async () => {
    const html = see("error");
    expect(page.week!.busy).toBe(true);
    expect(page.desk!.busy).toBe(true);
    expect(html).toContain('role="alert"');
    expect(html).toContain(RETRY);
    await page.week!.onRun("treino");
    expect(page.playWeek).not.toHaveBeenCalled();
    expect(page.update).not.toHaveBeenCalled();
  });

  it("keeps the notice in place while it is trying again", () => {
    see("error");
    expect(see("loading")).toContain(RETRY);
    expect(page.week!.busy).toBe(true);
    expect(see("ready")).not.toContain(RETRY);
    expect(page.week!.busy).toBe(false);
  });

  it("does not say there is no career when it could not be read", () => {
    page.hook.career = null;
    expect(see("error")).toContain(RETRY);
    expect(see("error")).not.toContain("nenhuma carreira");
    expect(see("empty")).toContain("nenhuma carreira");
  });
});

it.each(["ready", "offline"] as const)("does not stay locked when the career is %s", (status) => {
  // Guests are always "ready"; an account without internet plays "offline".
  expect(see(status)).not.toContain(RETRY);
  expect(page.week!.busy).toBe(false);
  expect(page.desk!.busy).toBe(false);
});

describe("a change the career refused", () => {
  it("is said out loud and opens no scene after the week", async () => {
    page.update.mockReturnValue(false);
    see("ready");
    await page.week!.onRun("treino");
    draw();
    expect(page.week!.error).toContain("tente de novo");
    expect(page.scene).toBeNull();

    page.update.mockReturnValue(true);
    await page.week!.onRun("treino");
    draw();
    expect(page.week!.error).toBe("");
    expect(page.scene!.scene).toBe(scene);
  });

  it("takes its scene along when the week is taken back while saving", async () => {
    see("ready");
    await page.week!.onRun("treino");
    page.hook.saving = true;
    see("ready");
    expect(page.scene).toBeNull();
    page.hook.saving = false;
    see("error");
    see("ready");
    expect(page.scene).toBeNull();
  });

  it("is said next to the decision and is not counted as taken", () => {
    page.update.mockReturnValue(false);
    see("ready");
    page.desk!.onCommit(played);
    expect(draw()).toContain("Não deu para guardar");
    expect(page.track).not.toHaveBeenCalled();

    page.update.mockReturnValue(true);
    page.desk!.onCommit(played);
    expect(draw()).not.toContain("Não deu para guardar");
    expect(page.track).toHaveBeenCalledOnce();
  });

  it("is said when it comes from a scene or from the press", async () => {
    see("ready");
    await page.week!.onRun("treino");
    draw();
    page.update.mockReturnValue(false);
    page.scene!.onEffect!({});
    expect(draw()).toContain("Não deu para guardar");
    page.slots = [];
    see("ready");
    expect(page.story!.update(played)).toBe(false);
    expect(draw()).toContain("Não deu para guardar");
  });
});

it("gives each panel that starts over with the week a key of its own", () => {
  // With one key for two neighbours React keeps last week's desk on the page
  // and draws the new one below it, one more after every week.
  const source = readFileSync(new URL("./carreira.tsx", import.meta.url), "utf8");
  expect(source).not.toContain("key={weekKey}");
  expect(source.match(/key=\{`(?:desk|week)-\$\{weekKey\}`\}/g)).toEqual([
    "key={`desk-${weekKey}`}",
    "key={`week-${weekKey}`}",
  ]);
});
