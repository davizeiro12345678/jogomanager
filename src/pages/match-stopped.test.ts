import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { mount, type Drawn } from "@/components/game/mounted.testing";

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR", t: (key: string) => key }) }));
const page = vi.hoisted(() => ({ career: null as unknown, navigate: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ Link: "a", useNavigate: () => page.navigate }));
vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({ career: page.career, settling: null, update: vi.fn(), isLoading: false }),
}));
vi.mock("@/components/game/cinematic/cinematic-loading", () => ({ useCinematicPreload() {} }));
vi.mock("@/components/game/LazyStadium", () => ({ Stadium3D: () => null }));
vi.mock("@/hooks/useMatchNarration", () => ({
  useMatchNarration: () => ({ narratorRef: { current: null } }),
}));
vi.mock("@/game/device", () => ({
  automaticCeiling: () => "baixa",
  detectQuality: () => "baixa",
  detectQualityByGpu: async () => "baixa",
  prefersReducedMotion: () => true,
}));
const notices = vi.hoisted(() => ({ warning: vi.fn(), dismiss: vi.fn() }));
vi.mock("sonner", () => ({ toast: notices }));
const match = vi.hoisted(() => ({
  onError: (_: string): void => undefined,
  controller: { pause: vi.fn(), setSpeed: vi.fn(), skip: vi.fn(), dispose: vi.fn() },
}));
vi.mock("@/game/simWorkerClient", () => ({
  createLiveMatchController: (options: { onError: typeof match.onError }) => {
    match.onError = options.onError;
    return match.controller;
  },
}));

import { initCareer } from "@/game/career";
import { withCareerWorld } from "@/game/career-world";
import { matchTroubleMessages } from "@/i18n/match-trouble-messages";
import { MatchPage } from "./match";

const words = matchTroubleMessages("pt-BR");
let props: Record<string, unknown>;
let draw: () => Drawn[];

beforeEach(() => {
  vi.clearAllMocks();
  const events = { addEventListener() {}, removeEventListener() {} };
  vi.stubGlobal("document", { ...events, hidden: false });
  vi.stubGlobal("window", { ...events, setTimeout: () => 0, clearTimeout() {} });
  page.career = withCareerWorld(initCareer("bra", "fla", "Marina Duarte"));
  const live = mount(MatchPage, {})().find((node: Drawn) => node.props["onSaved"])!;
  props = { ...live.props };
  draw = mount(live.type, props);
  draw();
});
afterEach(() => vi.unstubAllGlobals());

it("a career match that cannot go on keeps its warning, with the way to the club", () => {
  match.onError("stopped");
  // A skip asked of the dead match says it again: one notice, not two.
  match.onError("stopped");
  const [first, again] = notices.warning.mock.calls;
  expect(first![0]).toBe(words.stopped);
  expect(first![1]).toMatchObject({
    duration: Infinity,
    dismissible: false,
    action: { label: "Voltar à central" },
  });
  expect(first![1].id).toBeDefined();
  expect(again![1].id).toBe(first![1].id);
  expect(page.navigate).not.toHaveBeenCalled();
  first![1].action.onClick();
  expect(page.navigate).toHaveBeenCalledExactlyOnceWith({ to: "/club" });
});

it.each(["continued", "refused"] as const)("lets the notice of '%s' go by itself", (kind) => {
  match.onError(kind);
  expect(notices.warning).toHaveBeenCalledExactlyOnceWith(words[kind]);
});

it("takes the warning away with the match it speaks of", () => {
  match.onError("stopped");
  expect(notices.dismiss).not.toHaveBeenCalled();
  props["career"] = withCareerWorld(initCareer("bra", "pal", "Marina Duarte"));
  draw();
  expect(notices.dismiss).toHaveBeenCalledExactlyOnceWith(notices.warning.mock.calls[0]![1].id);
});
