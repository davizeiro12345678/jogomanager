import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCrowdVisibilityLayout } from "./crowd-visibility";
import { writeCrowdCamera } from "./crowd-mailbox";

vi.mock("./runtime", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./runtime")>();
  return { ...actual, loadGameWasm: vi.fn(async () => null) };
});

const layout = createCrowdVisibilityLayout(
  [{ x: 0, y: 0, z: 0 }],
  [{ center: { x: 0, y: 0, z: 0 }, radius: 1, indices: [0] }],
);

function camera() {
  const values = new Float64Array(33);
  writeCrowdCamera(values, {
    layout,
    camera: { x: 0, y: 0, z: 0 },
    frustumPlanes: new Float64Array(),
    projectedScale: 1,
    perspective: false,
    maxTiles: 1,
    maxInstances: 1,
    detailedPixels: 2,
    meshPixels: 1,
  });
  return values;
}

describe("crowd visibility worker sender validation", () => {
  const scope: {
    location?: { origin?: string };
    onmessage: ((event: Partial<MessageEvent<unknown>>) => void) | null;
    postMessage: ReturnType<typeof vi.fn>;
  } = {
    location: { origin: "https://jogomanager.com" },
    onmessage: null,
    postMessage: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetModules();
    scope.location = { origin: "https://jogomanager.com" };
    scope.onmessage = null;
    scope.postMessage.mockClear();
    vi.stubGlobal("self", scope);
    await import("./crowd-visibility.worker");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("drops untrusted and foreign-origin messages before dispatching to runtime", async () => {
    scope.onmessage?.({
      data: { type: "init", layout },
      origin: "https://evil.example",
      isTrusted: true,
    });
    scope.onmessage?.({
      data: { type: "init", layout },
      origin: "https://jogomanager.com",
      isTrusted: false,
    });
    scope.onmessage?.({
      data: { type: "init", layout },
      origin: "",
      isTrusted: false,
    });
    delete scope.location;
    scope.onmessage?.({
      data: { type: "init", layout },
      origin: "https://jogomanager.com",
      isTrusted: true,
    });
    await Promise.resolve();
    expect(scope.postMessage).not.toHaveBeenCalled();
  });

  it("accepts trusted empty-origin and same-origin requests and validates payload", async () => {
    scope.onmessage?.({ data: { type: "init", layout }, origin: "", isTrusted: true });
    await Promise.resolve();
    expect(scope.postMessage).toHaveBeenCalledWith({ type: "ready", wasm: false }, []);

    scope.postMessage.mockClear();
    scope.onmessage?.({
      data: { type: "select", camera: camera(), requestId: 3 },
      origin: "https://jogomanager.com",
      isTrusted: true,
    });
    expect(scope.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: "result", requestId: 3, packed: new Uint32Array([1]) }),
      expect.any(Array),
    );

    scope.postMessage.mockClear();
    scope.onmessage?.({
      data: null,
      origin: "https://jogomanager.com",
      isTrusted: true,
    });
    expect(scope.postMessage).toHaveBeenCalledWith({ type: "failed" }, []);
  });
});
