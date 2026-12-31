import { act, createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MATCH_SETTLEMENT_LEASE_MS } from "@/lib/multiplayer-settlement";
import type { MultiplayerRoomRecord } from "@/lib/multiplayer.functions";
import { installTestDom, mountScreen } from "./test-dom";

const finish = vi.hoisted(() => vi.fn());
vi.mock("@/lib/multiplayer.functions", () => ({ finishMatchRoom: finish }));
vi.mock("@/lib/silent-errors", () => ({ reportSilent: vi.fn() }));
installTestDom();
import { OTHER_WHISTLE_MS, useRoomSettlement } from "./use-room-settlement";

const room = (status: string, age = 0, authority = "legacy") =>
  ({
    id: "room",
    status,
    updated_at: new Date(Date.now() - age).toISOString(),
    settlement_authority: authority,
  }) as unknown as MultiplayerRoomRecord;
let state: ReturnType<typeof useRoomSettlement>;
function Probe(props: { room: MultiplayerRoomRecord; finished?: boolean; online?: boolean }) {
  state = useRoomSettlement(props.room, props.finished ?? false, props.online ?? true);
  return null;
}
const probe = (props: Parameters<typeof Probe>[0]) => createElement(Probe, props);
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  finish.mockReset().mockResolvedValue({ ok: true });
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("confirming the official score", () => {
  it("asks once when the match ends here, and never for a match still running", async () => {
    const live = room("live");
    const screen = await mountScreen(probe({ room: live }));
    await pass(5000);
    expect(finish).not.toHaveBeenCalled();
    await screen.show(probe({ room: live, finished: true }));
    // The opponent may still be seconds away from the final whistle.
    await pass(OTHER_WHISTLE_MS - 1);
    expect(finish).not.toHaveBeenCalled();
    await pass(5000);
    expect(finish).toHaveBeenCalledExactlyOnceWith({ data: { roomId: "room" } });
    await screen.unmount();
  });

  it("asks again when the request that was confirming died", async () => {
    finish.mockReturnValueOnce(new Promise(() => undefined));
    const screen = await mountScreen(probe({ room: room("live"), finished: true }));
    await pass(OTHER_WHISTLE_MS);
    const settling = room("settling");
    await screen.show(probe({ room: settling, finished: true }));
    await pass(MATCH_SETTLEMENT_LEASE_MS);
    expect(finish).toHaveBeenCalledOnce();
    await pass(1000);
    expect(finish).toHaveBeenCalledTimes(2);
    await screen.unmount();
  });

  it("waits while the other request renews its lease", async () => {
    const screen = await mountScreen(probe({ room: room("settling") }));
    for (let beat = 0; beat < 5; beat++) {
      await pass(20_000);
      await screen.show(probe({ room: room("settling") }));
    }
    expect(finish).not.toHaveBeenCalled();
    await screen.unmount();
  });

  it("takes over at once a confirmation abandoned before the page opened", async () => {
    const abandoned = room("settling", MATCH_SETTLEMENT_LEASE_MS + 1);
    const screen = await mountScreen(probe({ room: abandoned }));
    await pass(0);
    expect(finish).toHaveBeenCalledOnce();
    await screen.unmount();
  });

  it("asks again when the server gave up and put the room back to live", async () => {
    finish.mockResolvedValueOnce({ ok: false, reason: "simulation_failed" });
    const screen = await mountScreen(probe({ room: room("live"), finished: true }));
    await pass(OTHER_WHISTLE_MS);
    await screen.show(probe({ room: room("settling"), finished: true }));
    await screen.show(probe({ room: room("live"), finished: true }));
    await pass(3000);
    expect(finish).toHaveBeenCalledTimes(2);
    await screen.unmount();
  });

  it("stops after five refusals and lets the player try again", async () => {
    finish.mockResolvedValue({ ok: false, reason: "invalid_room" });
    const live = room("live");
    const screen = await mountScreen(probe({ room: live, finished: true }));
    for (let wait = 0; wait < 20; wait++) await pass(3000);
    expect(finish).toHaveBeenCalledTimes(5);
    expect(state.failed).toBe(true);
    finish.mockResolvedValue({ ok: true });
    await act(async () => state.retry());
    await pass(0);
    expect(state.failed).toBe(false);
    expect(finish).toHaveBeenCalledTimes(6);
    await screen.unmount();
  });

  it("keeps waiting, without giving up, while the server says it is too early", async () => {
    finish.mockResolvedValue({ ok: false, reason: "too_early" });
    const screen = await mountScreen(probe({ room: room("live"), finished: true }));
    await pass(OTHER_WHISTLE_MS);
    expect(state.early).toBe(true);
    await pass(MATCH_SETTLEMENT_LEASE_MS);
    expect(finish).toHaveBeenCalledOnce();
    for (let wait = 0; wait < 10; wait++) await pass(MATCH_SETTLEMENT_LEASE_MS + 1000);
    expect(finish.mock.calls.length).toBeGreaterThan(5);
    expect(state.failed).toBe(false);
    await screen.unmount();
  });

  it("asks nothing offline, after leaving, or in a room of the match authority", async () => {
    const live = room("live");
    const screen = await mountScreen(probe({ room: live, finished: true, online: false }));
    await pass(5000);
    await screen.show(probe({ room: room("settling", 90_000, "websocket"), finished: true }));
    await pass(90_000);
    expect(finish).not.toHaveBeenCalled();
    await screen.show(probe({ room: live, finished: true }));
    await screen.unmount();
    await pass(90_000);
    expect(finish).not.toHaveBeenCalled();
  });
});
