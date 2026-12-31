import { afterEach, expect, it, vi } from "vitest";
import { CROWD_ATLAS_HEIGHT, CROWD_ATLAS_WIDTH, paintCrowdAtlas } from "./crowd-atlas";

const input = { homeColor: "#e32027", awayColor: "#1f2833", occupancy: 0.83 };

function canvasRecorder() {
  const calls: Array<readonly [PropertyKey, ...unknown[]]> = [];
  const context = new Proxy({} as OffscreenCanvasRenderingContext2D, {
    get:
      (_target, key) =>
      (...args: unknown[]) =>
        calls.push([key, ...args]),
    set: (_target, key, value) => {
      calls.push([key, value]);
      return true;
    },
  });
  return { calls, context };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("transfers the full-size deterministic atlas and shares the compatibility painter", async () => {
  const fallback = canvasRecorder();
  paintCrowdAtlas(fallback.context, input);
  const worker = canvasRecorder();
  const bitmap = { close: vi.fn() };
  const make = vi.fn();
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      constructor(w: number, h: number) {
        make(w, h);
      }
      getContext() {
        return worker.context;
      }
      transferToImageBitmap() {
        return bitmap;
      }
    },
  );
  const scope = { onmessage: () => {}, postMessage: vi.fn() };
  vi.stubGlobal("self", scope);
  await import("./crowd-atlas.worker");
  (scope.onmessage as (message: { data: typeof input }) => void)({ data: input });
  expect(make).toHaveBeenCalledWith(CROWD_ATLAS_WIDTH, CROWD_ATLAS_HEIGHT);
  expect(scope.postMessage).toHaveBeenCalledExactlyOnceWith(bitmap, [bitmap]);
  expect(worker.calls).toEqual(fallback.calls);
  expect(worker.calls.filter(([command]) => command === "ellipse").length).toBeGreaterThan(4000);
});

it.each([1, 2] as const)("leaves no scale behind for the next paint at detail %i", (detail) => {
  const canvas = canvasRecorder();
  paintCrowdAtlas(canvas.context, { ...input, detail });
  const transforms = canvas.calls.filter(([command]) =>
    ["scale", "translate", "resetTransform", "save", "restore"].includes(String(command)),
  );
  expect(transforms.at(-1)).toEqual(["resetTransform"]);
});

it("signals fallback when a worker cannot get a 2D context", async () => {
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      getContext() {
        return null;
      }
    },
  );
  const scope = { onmessage: () => {}, postMessage: vi.fn() };
  vi.stubGlobal("self", scope);
  await import("./crowd-atlas.worker");
  (scope.onmessage as (message: { data: typeof input }) => void)({ data: input });
  expect(scope.postMessage).toHaveBeenCalledExactlyOnceWith(null);
});

it("rejects untrusted and foreign-origin messages while accepting same-origin and empty-origin messages", async () => {
  const bitmap = { close: vi.fn() };
  const make = vi.fn();
  const worker = canvasRecorder();
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      constructor(w: number, h: number) {
        make(w, h);
      }
      getContext() {
        return worker.context;
      }
      transferToImageBitmap() {
        return bitmap;
      }
    },
  );
  const scope: {
    location?: { origin?: string };
    onmessage: (event: Partial<MessageEvent<unknown>>) => void;
    postMessage: ReturnType<typeof vi.fn>;
  } = {
    location: { origin: "https://jogomanager.com" },
    onmessage: () => {},
    postMessage: vi.fn(),
  };
  vi.stubGlobal("self", scope);
  await import("./crowd-atlas.worker");

  scope.onmessage({ data: input, origin: "https://evil.example", isTrusted: true });
  scope.onmessage({ data: input, origin: "https://jogomanager.com", isTrusted: false });
  scope.onmessage({ data: input, origin: "", isTrusted: false });
  delete scope.location;
  scope.onmessage({ data: input, origin: "https://jogomanager.com", isTrusted: true });
  expect(make).not.toHaveBeenCalled();
  expect(scope.postMessage).not.toHaveBeenCalled();

  scope.location = { origin: "https://jogomanager.com" };
  scope.onmessage({ data: null, origin: "https://jogomanager.com", isTrusted: true });
  expect(scope.postMessage).toHaveBeenCalledExactlyOnceWith(null);
  scope.postMessage.mockClear();

  scope.onmessage({ data: input, origin: "", isTrusted: true });
  scope.onmessage({ data: input, origin: "https://jogomanager.com", isTrusted: true });
  expect(make).toHaveBeenCalledTimes(2);
  expect(scope.postMessage).toHaveBeenCalledTimes(2);
  expect(scope.postMessage).toHaveBeenNthCalledWith(1, bitmap, [bitmap]);
  expect(scope.postMessage).toHaveBeenNthCalledWith(2, bitmap, [bitmap]);
});
