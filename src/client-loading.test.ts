import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.doUnmock("./hydrate-app");
  vi.resetModules();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function loadClient({
  hidden = false,
  loading = false,
  painted = false,
  publicShell = true,
} = {}) {
  const hydrate = vi.fn();
  const load = vi.fn(() => ({ hydrateApp: hydrate }));
  vi.doMock("./hydrate-app", load);
  const frames: FrameRequestCallback[] = [];
  const events = new EventTarget();
  const document = {
    documentElement: { dataset: { publicShell: String(publicShell) } },
    hidden,
    readyState: loading ? "loading" : "complete",
    addEventListener: vi.fn(events.addEventListener.bind(events)),
    removeEventListener: vi.fn(events.removeEventListener.bind(events)),
  };
  vi.stubGlobal("document", document);
  vi.spyOn(performance, "getEntriesByName").mockImplementation((name) =>
    painted && name === "first-contentful-paint" ? [{ name } as PerformanceEntry] : [],
  );
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => frames.push(frame));
  await import("./client");
  await vi.dynamicImportSettled();
  return { document, events, frames, hydrate, load };
}

it("gives a visible public document two animation frames before loading the runtime", async () => {
  const { document, frames, hydrate, load } = await loadClient();
  expect(load).not.toHaveBeenCalled();
  frames.shift()!(0);
  expect(load).not.toHaveBeenCalled();
  frames.shift()!(16);
  await Promise.resolve();
  await vi.dynamicImportSettled();
  expect(load).toHaveBeenCalledOnce();
  expect(hydrate).toHaveBeenCalledOnce();
  expect(document.removeEventListener).toHaveBeenCalledWith(
    "visibilitychange",
    expect.any(Function),
  );
});

it("loads the runtime immediately when a public tab becomes hidden before paint", async () => {
  const { document, events, hydrate, load } = await loadClient();
  expect(load).not.toHaveBeenCalled();
  document.hidden = true;
  events.dispatchEvent(new Event("visibilitychange"));
  await Promise.resolve();
  await vi.dynamicImportSettled();
  expect(load).toHaveBeenCalledOnce();
  expect(hydrate).toHaveBeenCalledOnce();
  expect(document.removeEventListener).toHaveBeenCalledWith(
    "visibilitychange",
    expect.any(Function),
  );
});

it("waits for a streamed document that painted before its article arrived", async () => {
  const { events, frames, hydrate, load } = await loadClient({ loading: true, painted: true });
  expect(load).not.toHaveBeenCalled();
  events.dispatchEvent(new Event("DOMContentLoaded"));
  await Promise.resolve();
  await vi.dynamicImportSettled();
  expect(frames).toHaveLength(0);
  expect(hydrate).toHaveBeenCalledOnce();
});

it.each([{ hidden: true }, { painted: true }, { publicShell: false }])(
  "loads and hydrates immediately without waiting for paint when %j",
  async (options) => {
    const { frames, hydrate, load } = await loadClient(options);
    expect(frames).toHaveLength(0);
    expect(load).toHaveBeenCalledOnce();
    expect(hydrate).toHaveBeenCalledOnce();
  },
);
