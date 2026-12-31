import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEAT_ARENA_HEADER_BYTES } from "./seat-transform-contract";

describe("shared seat transforms worker sender validation", () => {
  const scope: {
    location?: { origin?: string };
    onmessage: ((event: Partial<MessageEvent<unknown>>) => Promise<void>) | null;
    postMessage: ReturnType<typeof vi.fn>;
  } = {
    location: { origin: "https://jogomanager.com" },
    onmessage: null,
    postMessage: vi.fn(),
  };

  async function buildValidRequest() {
    const count = 4;
    const memory = new WebAssembly.Memory({ initial: 1, maximum: 512, shared: true });
    const module = await WebAssembly.compile(
      readFileSync(new URL("./pkg/seat-transforms.wasm", import.meta.url)),
    );
    const matrices = SEAT_ARENA_HEADER_BYTES + count * 72;
    const colors = matrices + count * 64;
    const skins = colors + count * 12;
    const styles = skins + count * 12;
    return {
      module,
      memory,
      lane: 0,
      lanes: 2 as const,
      args: [0, 2, SEAT_ARENA_HEADER_BYTES, matrices, colors, skins, styles] as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ],
    };
  }

  beforeEach(async () => {
    vi.resetModules();
    scope.location = { origin: "https://jogomanager.com" };
    scope.onmessage = null;
    scope.postMessage.mockClear();
    vi.stubGlobal("self", scope);
    await import("./shared-seat-transforms.worker");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("drops untrusted and foreign-origin messages before validating or running WASM", async () => {
    const request = await buildValidRequest();
    await scope.onmessage?.({
      data: request,
      origin: "https://evil.example",
      isTrusted: true,
    });
    await scope.onmessage?.({
      data: request,
      origin: "https://jogomanager.com",
      isTrusted: false,
    });
    await scope.onmessage?.({
      data: request,
      origin: "",
      isTrusted: false,
    });
    delete scope.location;
    await scope.onmessage?.({
      data: request,
      origin: "https://jogomanager.com",
      isTrusted: true,
    });
    expect(scope.postMessage).not.toHaveBeenCalled();

    scope.location = { origin: "https://jogomanager.com" };
    await scope.onmessage?.({
      data: request,
      origin: "https://jogomanager.com",
      isTrusted: true,
    });
    expect(scope.postMessage).toHaveBeenCalledExactlyOnceWith({ type: "done", lane: 0 });
    expect(Atomics.load(new Int32Array(request.memory.buffer), 2)).toBe(1);
  });

  it("accepts empty-origin dedicated worker messages and rejects invalid or duplicate requests", async () => {
    const request = await buildValidRequest();
    await scope.onmessage?.({
      data: { invalid: true },
      origin: "",
      isTrusted: true,
    });
    expect(scope.postMessage).toHaveBeenLastCalledWith({ type: "failed" });

    await scope.onmessage?.({
      data: request,
      origin: "",
      isTrusted: true,
    });
    expect(scope.postMessage).toHaveBeenLastCalledWith({ type: "done", lane: 0 });

    await scope.onmessage?.({
      data: request,
      origin: "",
      isTrusted: true,
    });
    expect(scope.postMessage).toHaveBeenLastCalledWith({ type: "failed" });
  });
});
