import { afterEach, describe, expect, it, vi } from "vitest";

import { isIntegratedRenderer, prefersReducedMotion, watchReducedMotion } from "./device";

describe("reduced motion chosen inside the game", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["reduced", false, true],
    ["full", true, false],
    [undefined, true, true],
    [undefined, false, false],
  ])("game setting %s with system %s gives %s", (motion, system, expected) => {
    vi.stubGlobal("document", { documentElement: { dataset: motion ? { motion } : {} } });
    vi.stubGlobal("matchMedia", () => ({ matches: system }));
    expect(prefersReducedMotion()).toBe(expected);
  });

  it("tells an open scene when the player changes the setting", () => {
    const root = { dataset: { motion: "full" } };
    let mutate: () => void = () => undefined;
    const disconnect = vi.fn();
    vi.stubGlobal("document", { documentElement: root });
    vi.stubGlobal("matchMedia", undefined);
    vi.stubGlobal(
      "MutationObserver",
      class {
        constructor(callback: () => void) {
          mutate = callback;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const seen: boolean[] = [];
    const stop = watchReducedMotion((value) => seen.push(value));
    root.dataset.motion = "reduced";
    mutate();
    expect(seen).toEqual([true]);
    stop();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});

describe("system reduced-motion preference", () => {
  it("notifies an open scene when the OS preference changes and unsubscribes cleanly", () => {
    const original = globalThis.matchMedia;
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    const query = {
      matches: false,
      addEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === "function")
          listeners.add(listener as (event: MediaQueryListEvent) => void);
      },
      removeEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
        if (typeof listener === "function")
          listeners.delete(listener as (event: MediaQueryListEvent) => void);
      },
    } as unknown as MediaQueryList;
    Object.defineProperty(globalThis, "matchMedia", {
      configurable: true,
      value: () => query,
    });
    try {
      const changes: boolean[] = [];
      const unsubscribe = watchReducedMotion((value) => changes.push(value));
      for (const listener of listeners) listener({ matches: true } as MediaQueryListEvent);
      expect(changes).toEqual([true]);
      unsubscribe();
      for (const listener of listeners) listener({ matches: false } as MediaQueryListEvent);
      expect(changes).toEqual([true]);
    } finally {
      if (original)
        Object.defineProperty(globalThis, "matchMedia", { configurable: true, value: original });
      else Reflect.deleteProperty(globalThis, "matchMedia");
    }
  });
});

describe("video chip shared with the processor", () => {
  it.each([
    ["ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x000046A6) Direct3D11 vs_5_0 ps_5_0, D3D11)"],
    ["ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)"],
    ["ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)"],
    ["ANGLE (AMD, AMD Radeon 780M Graphics (0x000015BF) Direct3D11 vs_5_0 ps_5_0, D3D11)"],
    ["Google SwiftShader"],
  ])("recognises %s", (name) => expect(isIntegratedRenderer(name)).toBe(true));

  it.each([
    [
      "ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    ],
    ["ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics (0x000056A0) Direct3D11 vs_5_0 ps_5_0, D3D11)"],
    ["ANGLE (AMD, AMD Radeon RX 6700 XT (0x000073DF) Direct3D11 vs_5_0 ps_5_0, D3D11)"],
    ["ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)"],
  ])("leaves %s alone", (name) => expect(isIntegratedRenderer(name)).toBe(false));
});
