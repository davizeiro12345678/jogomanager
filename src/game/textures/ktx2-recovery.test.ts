import type { WebGLRenderer } from "three";
import { afterEach, expect, it, vi } from "vitest";
import { disposeKtx2, ktx2, needsKtx2ProceduralFallback, onKtx2Ready, retainKtx2 } from "./ktx2";

const { load, alternateProfile } = vi.hoisted(() => ({
  load: vi.fn(),
  alternateProfile: new WeakSet<object>(),
}));

vi.mock("three/examples/jsm/loaders/KTX2Loader.js", () => ({
  KTX2Loader: class {
    workerConfig = { bptcSupported: true };
    load = load;
    dispose() {}
    detectSupport(renderer: object) {
      this.workerConfig.bptcSupported = !alternateProfile.has(renderer);
      return this;
    }
    setTranscoderPath() {
      return this;
    }
    setWorkerLimit() {
      return this;
    }
  },
}));
vi.mock("@/game/device-workload", () => ({ deviceTextureDecodeWorkers: () => 1 }));

afterEach(() => {
  disposeKtx2();
  load.mockClear();
  vi.unstubAllGlobals();
});

it("requeues mounted material textures when a same-turn replacement has a different profile", async () => {
  vi.stubGlobal("window", {});
  vi.stubGlobal("navigator", {});
  const release = retainKtx2({} as WebGLRenderer);
  const replacement = {} as WebGLRenderer;
  alternateProfile.add(replacement);
  const refresh = vi.fn(() => ktx2("hairDetailNormal"));
  const unsubscribe = onKtx2Ready(refresh);
  try {
    ktx2("hairDetailNormal");
    await Promise.resolve();
    expect(load).toHaveBeenCalledTimes(1);

    release();
    const releaseReplacement = retainKtx2(replacement);
    try {
      await Promise.resolve();
      expect(refresh.mock.calls).toEqual([[true], [false]]);
      expect(load).toHaveBeenCalledTimes(2);
      expect(load.mock.calls[1]?.[0]).toBe("/textures/match-v2/hair-normal.ktx2");
    } finally {
      releaseReplacement();
    }
  } finally {
    release();
    unsubscribe();
  }
});

it("requeues mounted material textures after the last renderer is lost and reacquired", async () => {
  vi.stubGlobal("window", {});
  vi.stubGlobal("navigator", {});
  const renderer = {} as WebGLRenderer;
  const release = retainKtx2(renderer);
  ktx2("hairDetailNormal");
  await Promise.resolve();
  expect(load).toHaveBeenCalledTimes(1);

  const refresh = vi.fn(() => ktx2("hairDetailNormal"));
  const unsubscribe = onKtx2Ready(refresh);
  const releasePeer = retainKtx2({} as WebGLRenderer);
  try {
    releasePeer();
    await Promise.resolve();
    expect(refresh).not.toHaveBeenCalled();

    release();
    const releaseReattached = retainKtx2(renderer);
    try {
      await Promise.resolve();
      expect(refresh).not.toHaveBeenCalled();
      expect(load).toHaveBeenCalledTimes(1);
    } finally {
      releaseReattached();
    }
    await Promise.resolve();
    expect(refresh).toHaveBeenCalledExactlyOnceWith(true);

    const releaseRestored = retainKtx2(renderer);
    try {
      await Promise.resolve();
      expect(refresh).toHaveBeenNthCalledWith(2, false);
      expect(load).toHaveBeenCalledTimes(2);
      expect(load.mock.calls[1]?.[0]).toBe("/textures/match-v2/hair-normal.ktx2");
    } finally {
      releaseRestored();
    }
  } finally {
    release();
    unsubscribe();
  }
});

it("retries synchronous loader failures and eventually enables the procedural fallback", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", {});
  vi.stubGlobal("navigator", {});
  load.mockImplementation(() => {
    throw new Error("texture loader unavailable");
  });
  const release = retainKtx2({} as WebGLRenderer);
  try {
    expect(ktx2("hairDetailNormal")).toBeNull();
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(1);
    expect(needsKtx2ProceduralFallback("hairDetailNormal")).toBe(false);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(load).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load).toHaveBeenCalledTimes(3);
    expect(needsKtx2ProceduralFallback("hairDetailNormal")).toBe(true);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(load).toHaveBeenCalledTimes(3);
  } finally {
    release();
    disposeKtx2();
    load.mockReset();
    vi.useRealTimers();
  }
});

it("treats malformed KTX2 decode errors as permanent and coalesces same-turn notifications", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", {});
  vi.stubGlobal("navigator", {});
  const onErrorHandlers: Array<(error: unknown) => void> = [];
  load.mockImplementation(
    (_url: string, _onLoad: unknown, _onProgress: unknown, onError: (e: unknown) => void) => {
      onErrorHandlers.push(onError);
    },
  );
  const release = retainKtx2({} as WebGLRenderer);
  const refresh = vi.fn();
  const unsubscribe = onKtx2Ready(refresh);
  try {
    ktx2("fiberNormal");
    ktx2("fiberRough");
    await vi.advanceTimersByTimeAsync(0);
    expect(load).toHaveBeenCalledTimes(1);
    expect(load.mock.calls[0]?.[0]).toBe("/textures/studio-v1/fiber_normal.ktx2");

    // Fail first texture with a permanent Basis header error; second starts next.
    onErrorHandlers[0]?.("THREE.KTX2Loader:\tInvalid or unsupported .ktx2 file");
    await vi.advanceTimersByTimeAsync(0);
    expect(needsKtx2ProceduralFallback("fiberNormal")).toBe(true);
    expect(load).toHaveBeenCalledTimes(2);
    expect(load.mock.calls[1]?.[0]).toBe("/textures/studio-v1/fiber_rough.ktx2");

    // Failing again in same microtask turn only notifies listeners once per coalesced flush.
    refresh.mockClear();
    onErrorHandlers[1]?.(new Error("Missing KTX 2.0 identifier."));
    await Promise.resolve();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(needsKtx2ProceduralFallback("fiberRough")).toBe(true);

    // Neither permanent decode error should schedule retries.
    await vi.advanceTimersByTimeAsync(120_000);
    expect(load).toHaveBeenCalledTimes(2);
  } finally {
    unsubscribe();
    release();
    disposeKtx2();
    load.mockReset();
    vi.useRealTimers();
  }
});
