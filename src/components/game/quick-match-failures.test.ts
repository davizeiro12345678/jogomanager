import { beforeEach, expect, it, vi } from "vitest";

import { press, mount, settled, textOf, type Drawn } from "./mounted.testing";

vi.mock("react", async (original) =>
  (await import("./mounted.testing")).mountedReact(await original()),
);
const useT = vi.hoisted(() => () => ({ lang: "pt-BR", dir: "ltr", t: (key: string) => key }));
vi.mock("@/i18n/provider", () => ({ useT }));
vi.mock("@/i18n/context", () => ({ useT }));
vi.mock("@tanstack/react-router", () => ({ Link: "a" }));
vi.mock("@/components/game/Stadium3D", () => ({ Stadium3D: () => null }));
vi.mock("@/hooks/useMatchNarration", () => ({
  useMatchNarration: () => ({ narratorRef: { current: null } }),
}));
vi.mock("@/hooks/useSavedText", () => ({ useCommentary: () => () => null }));
vi.mock("@/lib/career-analytics-id", () => ({ existingCareerAnalyticsId: () => null }));
const load = vi.hoisted(() => vi.fn());
vi.mock("@/game/quick-match-entry", () => ({ loadQuickLive: load }));
const match = vi.hoisted(() => ({
  options: null as unknown as {
    onError: (kind: string) => void;
    onFinished: (view: unknown) => void;
    view: unknown;
  },
  controller: { pause: vi.fn(), setSpeed: vi.fn(), skip: vi.fn(), dispose: vi.fn() },
}));
vi.mock("@/game/simWorkerClient", () => ({
  createLiveMatchController: (options: typeof match.options) => {
    match.options = options;
    return match.controller;
  },
}));

import { DEFAULT_QUICK_MATCH_LEAGUE } from "@/game/quick-match-catalog";
import { SkippingNote } from "@/features/match/SkippingNote";
import { matchTroubleMessages } from "@/i18n/match-trouble-messages";
import QuickLive from "./QuickLive";
import { QuickMatchPage } from "./QuickMatchPage";

const [, , third] = DEFAULT_QUICK_MATCH_LEAGUE.clubs;
const words = matchTroubleMessages("pt-BR");
const withText = (drawn: Drawn[], text: string) =>
  drawn.find((node) => node.type === "button" && textOf(node) === text);
const alert = (drawn: Drawn[]) => drawn.find((node) => node.props["role"] === "alert");

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  const page = { addEventListener() {}, removeEventListener() {} };
  vi.stubGlobal("document", { ...page, hidden: false });
  vi.stubGlobal("window", { ...page, location: { search: "?q=baixa" }, scrollTo() {} });
});

it("keeps the chosen teams when the match does not download, and Play tries again", async () => {
  const Match = () => null;
  load.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ default: Match });
  const start = { focus: vi.fn() };
  const draw = mount(QuickMatchPage, {}, (drawn) => {
    const button = withText(drawn, "quick.start");
    if (button) (button.props["ref"] as { current: unknown }).current = start;
  });
  const teams = () => draw().filter((node) => node.props["other"] !== undefined);
  (teams()[0]!.props["onChange"] as (id: string) => void)(third!.id);

  press(withText(draw(), "quick.start"));
  expect(withText(draw(), "quick.start")).toBeUndefined();
  await settled();
  expect(textOf(alert(draw()))).toContain("A partida não abriu.");
  expect(start.focus).toHaveBeenCalledOnce();
  expect(teams()[0]!.props["value"]).toBe(third!.id);

  press(withText(draw(), "quick.start"));
  await settled();
  expect(load).toHaveBeenCalledTimes(2);
  expect(draw().find((node) => node.type === Match)!.props).toMatchObject({ myId: third!.id });
});

function live() {
  const onExit = vi.fn();
  const [home, away] = DEFAULT_QUICK_MATCH_LEAGUE.clubs;
  const draw = mount(QuickLive, {
    myId: home!.id,
    oppId: away!.id,
    difficulty: "normal",
    seed: "falha",
    onExit,
  });
  draw();
  const skipping = () => draw().find((node) => node.type === SkippingNote)!.props["skipping"];
  return { draw, onExit, skipping, skip: () => press(withText(draw(), "match.skip")) };
}

it("offers the way out of a match that cannot go on, and stops its controls", () => {
  const { draw, onExit, skip, skipping } = live();
  skip();
  expect(skipping()).toBe(true);
  match.options.onError("stopped");
  expect(skipping()).toBe(false);
  const drawn = draw();
  expect(textOf(alert(drawn))).toBe(words.stopped);
  expect(withText(drawn, "match.skip")!.props["disabled"]).toBe(true);
  const controls = ["match.speed", "match.pause"].map((label) =>
    drawn.find((node) => node.props["aria-label"] === label),
  );
  for (const control of controls) expect(control!.props["disabled"]).toBe(true);
  press(withText(drawn, "match.back"));
  expect(onExit).toHaveBeenCalledOnce();
});

it("goes on saying that it skips when another simulation takes over", () => {
  const { draw, skip, skipping } = live();
  skip();
  match.options.onError("continued");
  expect(skipping()).toBe(true);
  expect(textOf(alert(draw()))).toBe(words.continued);
  match.options.onFinished(match.options.view);
  expect(skipping()).toBe(false);
});

it("takes the note back when the skip was refused", () => {
  const { skip, skipping } = live();
  skip();
  match.options.onError("refused");
  expect(skipping()).toBe(false);
});

it("takes a passing warning away, and keeps the one of a match that stopped", () => {
  vi.useFakeTimers();
  const { draw } = live();
  match.options.onError("continued");
  expect(alert(draw())).toBeDefined();
  vi.advanceTimersByTime(10_000);
  expect(alert(draw())).toBeUndefined();
  match.options.onError("stopped");
  draw();
  vi.advanceTimersByTime(60_000);
  expect(alert(draw())).toBeDefined();
});
