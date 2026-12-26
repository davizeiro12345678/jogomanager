import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer, resign } from "@/game/career";
import type { CareerState } from "@/game/types";
import { I18nContext } from "@/i18n/context";

const state = vi.hoisted(() => ({ career: null as unknown, pathname: "/squad" }));

vi.mock("@/hooks/useCareer", async (original) => ({
  ...(await original<typeof import("@/hooks/useCareer")>()),
  useSignedIn: () => false,
  useCareer: () => ({
    career: state.career,
    settling: null,
    isLoading: false,
    signedIn: false,
    status: "ready",
    sync: "local",
    update: () => true,
    retry: async () => undefined,
  }),
}));
vi.mock("@/hooks/useAuthUserId", () => ({ useAuthUserId: () => null }));
vi.mock("@/hooks/useAthlete", () => ({ useAthleteSlots: () => ({ slots: [], error: null }) }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useNavigate: () => vi.fn(),
  useLocation: ({ select }: { select: (location: { pathname: string }) => unknown }) =>
    select({ pathname: state.pathname }),
  Link: ({ children, to, className }: { children: ReactNode; to: string; className?: string }) =>
    createElement("a", { href: to, className }, children),
}));

import { CareersHub } from "@/pages/carreiras";
import { CoachWeekPlanner } from "./coach/CoachWeekPlanner";
import { GameShell } from "./GameShell";

const draw = (element: ReactElement) =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang: "pt-BR", setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      element,
    ),
  );
const shell = () =>
  draw(createElement(GameShell, { career: state.career as CareerState, children: "página" }));
/** The one button of the header that leads somewhere. */
const headerAction = (html: string) =>
  /<a href="([^"]*)" class="[^"]*career-header-play[^"]*">/.exec(html)?.[1];

let coach: CareerState;
beforeEach(() => {
  coach = initCareer("bra", "fla", "Ana");
  Object.assign(state, { career: coach, pathname: "/squad" });
});

describe("the ways on for a coach without a club", () => {
  it("turns the play button of the header into the offers", () => {
    expect(headerAction(shell())).toBe("/match");
    state.career = resign(coach);
    expect(headerAction(shell())).toBe("/board");
    expect(shell()).not.toContain('href="/match"');
  });

  it("does not offer the page that is already open, nor name a match he will not play", () => {
    state.career = resign(coach);
    state.pathname = "/board";
    expect(headerAction(shell())).toBeUndefined();
    state.pathname = "/pre-jogo";
    expect(shell()).not.toMatch(/<strong>[A-Z]{3} × [A-Z]{3}<\/strong>/);
  });

  it("opens the offers from the careers hub, where they are listed", () => {
    expect(draw(createElement(CareersHub))).toContain('href="/dashboard"');
    state.career = resign(coach);
    const hub = draw(createElement(CareersHub));
    expect(hub).toMatch(/<a href="\/board"[^>]*>Ver propostas/);
    expect(hub).not.toContain('href="/carreira"');
  });

  it("leads from the coach's week, which he can no longer play, to the board", () => {
    const week = (career: CareerState) =>
      draw(createElement(CoachWeekPlanner, { career, busy: false, error: "", onRun: vi.fn() }));
    expect(week(coach)).not.toContain('href="/board"');
    expect(week(resign(coach))).toContain('href="/board"');
  });
});
