import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { LiveWorkerRequest } from "./live-match";
import { buildTeamSetup } from "./quickMatch";

vi.mock("./match-execution", () => ({
  initializeMatchExecution: async (sim: { executionContract: () => unknown }) =>
    sim.executionContract(),
}));
vi.mock("./rapier-ball-visual", () => ({ createRapierVisualPhysics: async () => null }));

type Harness = {
  name: string;
  onmessage?: (event: MessageEvent<LiveWorkerRequest>) => void;
  postMessage: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  performance.clearMarks();
  vi.resetModules();
});
afterEach(() => {
  performance.clearMarks();
  vi.unstubAllGlobals();
});

it.each([
  ["", []],
  [
    "stadium-live-match-startup",
    [
      "receiver-ready",
      "start-admitted",
      "start-dequeued",
      "sim-import-start",
      "sim-imported",
      "sim-constructed",
      "execution-start",
      "execution-ready",
      "first-snapshot-published",
      "ready-posted",
    ],
  ],
])("records only opt-in startup stages for Worker name %j", async (name, expected) => {
  const worker: Harness = { name, postMessage: vi.fn() };
  vi.stubGlobal("self", worker);
  await import("./match.worker");
  const emit = (data: LiveWorkerRequest) =>
    worker.onmessage?.({ data } as MessageEvent<LiveWorkerRequest>);
  try {
    emit({
      id: 1,
      type: "startLive",
      home: buildTeamSetup("fla"),
      away: buildTeamSetup("pal"),
      seed: "startup-diagnostic",
      compact: true,
    });
    await vi.waitFor(() =>
      expect(worker.postMessage).toHaveBeenCalledWith({ id: 1, ok: true, type: "ready" }),
    );
    expect(worker.postMessage.mock.calls.map(([message]) => message.type).slice(0, 3)).toEqual([
      "recovery",
      "packedSnapshot",
      "ready",
    ]);
    expect(
      performance
        .getEntriesByType("mark")
        .map(({ name: label }) => label)
        .filter((label) => label.startsWith("pfm-match-worker-startup:"))
        .map((label) => label.split(":").at(-1)),
    ).toEqual(expected);
  } finally {
    emit({ id: 2, type: "stopLive" });
    await vi.waitFor(() =>
      expect(worker.postMessage).toHaveBeenCalledWith({ id: 2, ok: true, type: "command" }),
    );
  }
});
