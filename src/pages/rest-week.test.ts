import { beforeEach, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import type { CareerState } from "@/game/types";

const now = vi.hoisted(() => ({ career: null as unknown }));

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR", t: (key: string) => key }) }));
vi.mock("@/components/game/cinematic/cinematic-loading", () => ({
  useCinematicPreload: () => undefined,
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useNavigate: () => () => undefined,
}));
vi.mock("@/hooks/useCareer", async (original) => ({
  ...(await original<typeof import("@/hooks/useCareer")>()),
  useCareer: () => ({ career: now.career, settling: null, status: "ready", update: () => true }),
}));

import { Navigate } from "@tanstack/react-router";

import { mount, textOf } from "@/components/game/mounted.testing";
import { MatchPage } from "./match";
import { VisualPage } from "./visual";

const base = initCareer("bra", "fla", "Ana");
beforeEach(() => {
  now.career = base;
});

it("leads from the match to the way through a week without one", () => {
  const away = (career: CareerState) => {
    now.career = career;
    return mount(MatchPage, {})().find((node) => node.type === Navigate)?.props["to"];
  };
  const rest = {
    ...base,
    fixtures: base.fixtures.filter((f) => f.round !== 1 || ![f.home, f.away].includes("fla")),
  };
  expect(away(rest)).toBe("/pre-jogo");
  expect(away(base)).toBeUndefined();
  // Over is over: that has its own words.
  expect(away({ ...base, round: 99 })).toBeUndefined();
});

it("offers the grass of the clubs that are in the division now", () => {
  now.career = { ...base, leagueClubs: { bra: ["fla", "gre"] } };
  const names = mount(VisualPage, {})()
    .flatMap((node) => [textOf(node), node.props["label"]])
    .join("\n");
  expect(names).toContain("Grêmio");
  expect(names).not.toContain("Palmeiras");
});
