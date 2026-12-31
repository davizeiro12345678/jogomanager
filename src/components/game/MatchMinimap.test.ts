import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SimView } from "@/game/sim-contracts";

const react = vi.hoisted(() => ({
  canvas: null as unknown,
  effect: null as (() => void | (() => void)) | null,
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useRef: () => ({ current: react.canvas }),
  useEffect: (effect: () => void | (() => void)) => {
    react.effect = effect;
  },
}));
vi.mock("@/i18n/context", () => ({ useT: () => ({ lang: "pt-BR" }) }));

import { MatchPitchFallback } from "./MatchMinimap";

const view = {
  possession: "home",
  home: { primary: "#10b981" },
  away: { primary: "#ef4444" },
  ball: { x: 0, z: 0 },
  players: [],
} as unknown as SimView;

let now = 1000;
let nextId = 1;
const pending = new Map<number, FrameRequestCallback>();
const clearRect = vi.fn();

/** Runs every frame that is waiting, as one browser repaint would. */
function repaint() {
  now += 100;
  const frames = [...pending.values()];
  pending.clear();
  for (const frame of frames) frame(now);
}

function mount(paused: boolean) {
  MatchPitchFallback({ view, paused, onRetry: () => {} });
  return react.effect!() as () => void;
}

beforeEach(() => {
  pending.clear();
  clearRect.mockClear();
  const context = new Proxy(
    { clearRect, createRadialGradient: () => ({ addColorStop: () => {} }) },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  react.canvas = { getContext: () => context };
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => {
    pending.set(nextId, frame);
    return nextId++;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => pending.delete(id));
});

afterEach(() => vi.unstubAllGlobals());

it("keeps one frame loop while the 2D pitch is live and none after it unmounts", () => {
  const unmount = mount(false);
  expect(clearRect).toHaveBeenCalledOnce();
  expect(pending.size).toBe(1);
  repaint();
  repaint();
  expect(clearRect).toHaveBeenCalledTimes(3);
  expect(pending.size).toBe(1);
  unmount();
  expect(pending.size).toBe(0);
});

it("draws a paused 2D pitch once without starting a loop", () => {
  mount(true);
  expect(clearRect).toHaveBeenCalledOnce();
  expect(pending.size).toBe(0);
});
