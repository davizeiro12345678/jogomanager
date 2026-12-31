import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  nudgeCameraOrbit,
  peekPitchLocation,
  resetCameraInteraction,
  toggleCameraPlayerFocus,
} from "@/game/camera-interaction";
import type { SimView } from "@/game/sim-contracts";

const hooks = vi.hoisted(() => ({
  slots: [] as unknown[],
  index: 0,
  effects: new Map<number, { deps: unknown[] | undefined; cleanup: (() => void) | undefined }>(),
  pendingEffects: [] as Array<{
    slot: number;
    effect: () => void | (() => void);
    deps: unknown[] | undefined;
  }>,
  mockCanvas: null as { getContext: (kind: string) => unknown } | null,
}));

vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  const slotValue = <T>(initialize: () => T) => {
    const slot = hooks.index++;
    if (!(slot in hooks.slots)) hooks.slots[slot] = initialize();
    return { slot, value: hooks.slots[slot] as T };
  };
  return {
    ...react,
    memo: <T>(component: T) => component,
    useState: <T>(initial: T | (() => T)) => {
      const { slot, value } = slotValue(() =>
        typeof initial === "function" ? (initial as () => T)() : initial,
      );
      const setState = (next: T | ((prev: T) => T)) => {
        hooks.slots[slot] =
          typeof next === "function" ? (next as (prev: T) => T)(hooks.slots[slot] as T) : next;
      };
      return [value, setState] as const;
    },
    useRef: <T>(initial: T) => slotValue(() => ({ current: hooks.mockCanvas ?? initial })).value,
    useSyncExternalStore: <T>(
      subscribe: (onStoreChange: () => void) => () => void,
      getSnapshot: () => T,
    ) => {
      const { slot } = slotValue(() => ({ unsub: null as (() => void) | null }));
      const entry = hooks.slots[slot] as { unsub: (() => void) | null };
      if (!entry.unsub) {
        entry.unsub = subscribe(() => {});
      }
      return getSnapshot();
    },
    useEffect: (effect: () => void | (() => void), deps?: unknown[]) => {
      const slot = hooks.index++;
      const prev = hooks.effects.get(slot);
      const changed =
        !prev ||
        !deps ||
        !prev.deps ||
        deps.length !== prev.deps.length ||
        deps.some((d, i) => !Object.is(d, prev.deps![i]));
      if (changed) {
        hooks.pendingEffects.push({ slot, effect, deps });
      }
    },
  };
});

vi.mock("@/i18n/context", () => ({ useT: () => ({ lang: "pt-BR", t: (key: string) => key }) }));

import { LiveMinimap } from "./LiveMinimap";

function flushEffects() {
  for (const item of hooks.pendingEffects.splice(0)) {
    hooks.effects.get(item.slot)?.cleanup?.();
    const cleanup = item.effect();
    hooks.effects.set(item.slot, {
      deps: item.deps,
      cleanup: typeof cleanup === "function" ? cleanup : undefined,
    });
  }
}

function unmountEffects() {
  for (const entry of hooks.effects.values()) {
    entry.cleanup?.();
  }
  hooks.effects.clear();
  for (const slot of hooks.slots) {
    if (slot && typeof slot === "object" && "unsub" in slot && typeof slot.unsub === "function") {
      (slot.unsub as () => void)();
    }
  }
}

function createMockCtx() {
  return {
    globalAlpha: 1,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    setLineDash: vi.fn(),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
  };
}

function createSimView(): SimView {
  return {
    possession: "home",
    home: { primary: "#10b981" },
    away: { primary: "#ef4444" },
    ball: { x: 0, z: 0, vx: 0, vz: 0, height: 0.12, holder: null },
    players: [
      {
        id: "home-9",
        side: "home",
        name: "Camisa 9",
        number: 9,
        pos: "ST",
        x: 10,
        z: 4,
        vx: 0,
        vz: 0,
        sentOff: false,
      },
    ],
  } as unknown as SimView;
}

describe("LiveMinimap requestAnimationFrame lifecycle", () => {
  let nextRafId = 1;
  let activeRafs = new Map<number, FrameRequestCallback>();
  let nowMs = 1000;
  let mockCtx: ReturnType<typeof createMockCtx>;
  let windowListeners: Map<string, Set<EventListenerOrEventListenerObject>>;

  beforeEach(() => {
    resetCameraInteraction();
    hooks.slots.length = 0;
    hooks.index = 0;
    hooks.effects.clear();
    hooks.pendingEffects.length = 0;
    nextRafId = 1;
    activeRafs = new Map();
    nowMs = 1000;
    mockCtx = createMockCtx();
    hooks.mockCanvas = {
      getContext: (kind: string) => (kind === "2d" ? mockCtx : null),
    };
    windowListeners = new Map();

    vi.stubGlobal("window", {
      addEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
        if (!windowListeners.has(type)) windowListeners.set(type, new Set());
        windowListeners.get(type)!.add(fn);
      },
      removeEventListener: (type: string, fn: EventListenerOrEventListenerObject) => {
        windowListeners.get(type)?.delete(fn);
      },
    });
    vi.stubGlobal("performance", { now: () => nowMs });
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn((cb: FrameRequestCallback) => {
        const id = nextRafId++;
        activeRafs.set(id, cb);
        return id;
      }),
    );
    vi.stubGlobal(
      "cancelAnimationFrame",
      vi.fn((id: number) => {
        activeRafs.delete(id);
      }),
    );
  });

  afterEach(() => {
    unmountEffects();
    hooks.mockCanvas = null;
    resetCameraInteraction();
    vi.unstubAllGlobals();
  });

  it("schedules a single rAF loop, does not leak on camera-interaction revisions, and cancels on unmount", () => {
    const view = createSimView();
    const render = () => {
      hooks.index = 0;
      (LiveMinimap as unknown as (props: { view: SimView }) => unknown)({ view });
      flushEffects();
    };

    // Initial mount: draws once synchronously and schedules exactly 1 rAF callback.
    render();
    expect(requestAnimationFrame).toHaveBeenCalledTimes(1);
    expect(activeRafs.size).toBe(1);
    expect(mockCtx.clearRect).toHaveBeenCalledTimes(1);

    // Advance within the 84ms throttle window: rAF fires, keeps single loop, skips draw.
    const [firstId, firstCb] = activeRafs.entries().next().value!;
    activeRafs.delete(firstId);
    nowMs += 16;
    firstCb(nowMs);
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
    expect(activeRafs.size).toBe(1);
    expect(mockCtx.clearRect).toHaveBeenCalledTimes(1);

    // Increment camera-interaction revision multiple times and re-render LiveMinimap.
    nudgeCameraOrbit(0.25, 0.05);
    render();
    peekPitchLocation(12, -8, 4000);
    render();
    toggleCameraPlayerFocus("home-9");
    render();
    resetCameraInteraction();
    render();

    // Still only 1 active rAF loop (no extra loops spawned on revision updates).
    expect(requestAnimationFrame).toHaveBeenCalledTimes(2);
    expect(activeRafs.size).toBe(1);

    // Because subscribeCameraInteraction reset the throttle (`last = -Infinity`),
    // the very next rAF tick redraws even though only 16ms elapsed since last tick.
    const [nextId, nextCb] = activeRafs.entries().next().value!;
    activeRafs.delete(nextId);
    nowMs += 16;
    nextCb(nowMs);
    expect(mockCtx.clearRect).toHaveBeenCalledTimes(2);
    expect(requestAnimationFrame).toHaveBeenCalledTimes(3);
    expect(activeRafs.size).toBe(1);

    // Unmount cancels the single active rAF handle and unsubscribes listeners.
    const [finalId, staleCb] = activeRafs.entries().next().value!;
    unmountEffects();
    expect(cancelAnimationFrame).toHaveBeenCalledWith(finalId);
    expect(activeRafs.size).toBe(0);

    // Guard check: even if a stale callback fires after unmount, it will not reschedule.
    const callsBeforeStale = vi.mocked(requestAnimationFrame).mock.calls.length;
    nowMs += 100;
    staleCb(nowMs);
    expect(requestAnimationFrame).toHaveBeenCalledTimes(callsBeforeStale);
    expect(activeRafs.size).toBe(0);
  });
});
