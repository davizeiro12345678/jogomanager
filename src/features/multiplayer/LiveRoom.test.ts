import { act, createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MultiplayerRoomRecord } from "@/lib/multiplayer.functions";
import { installTestDom, mountScreen } from "./test-dom";

const mocks = vi.hoisted(() => ({
  lang: "pt-BR",
  options: null as null | {
    onSnapshot: (view: unknown) => void;
    onFinished: (view: unknown) => void;
  },
  controller: { pause: vi.fn(), setSpeed: vi.fn(), skip: vi.fn(), dispose: vi.fn() },
  view: null as null | { time: number },
  opponentSays: undefined as undefined | (() => void),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) =>
    createElement("a", { href: to }, children),
}));
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: mocks.lang }) }));
vi.mock("@/components/game/Stadium3D", () => ({ Stadium3D: () => null }));
vi.mock("@/components/game/Crest", () => ({ Crest: () => null }));
vi.mock("@/game/device", () => ({ detectQuality: () => "media" }));
vi.mock("@/game/quickMatch", () => ({ buildTeamSetup: (id: string) => ({ id }) }));
vi.mock("@/game/data/leagues", () => ({
  CLUBS: { alfa: { name: "Alfa", short: "ALF" }, beta: { name: "Beta", short: "BET" } },
}));
vi.mock("@/game/live-match", () => ({
  WorkerMatchView: class {
    time = 0;
    stats = { home: { goals: 0 }, away: { goals: 0 } };
    finished = false;
    minute = () => Math.floor(this.time / 60);
    constructor() {
      mocks.view = this;
    }
  },
}));
vi.mock("@/game/simWorkerClient", () => ({
  createLiveMatchController: (options: typeof mocks.options) => {
    mocks.options = options;
    return mocks.controller;
  },
}));
vi.mock("./RoomChat", () => ({
  RoomChat: ({ onOpponentMessage }: { onOpponentMessage?: () => void }) => {
    mocks.opponentSays = onOpponentMessage;
    return "conversa";
  },
}));
const { document } = installTestDom();
import { LiveRoom } from "./LiveRoom";

const kickoff = Date.parse("2026-12-30T20:00:00.000Z");
const room = {
  id: "10000000-0000-4000-8000-000000000001",
  host_id: "host",
  guest_id: "guest",
  host_club: "alfa",
  guest_club: "beta",
  status: "live",
  minute: 0,
  state: {},
  settlement_authority: "legacy",
  updated_at: new Date(kickoff).toISOString(),
} as unknown as MultiplayerRoomRecord;
const onFinished = vi.fn();
const screen = (patch: object = {}) =>
  createElement(LiveRoom, {
    room,
    userId: "guest",
    lobbyAt: 0,
    online: true,
    leaving: false,
    leaveError: null,
    onFinished,
    onExit: () => undefined,
    ...patch,
  });
const minutesLater = (value: number) => vi.setSystemTime(kickoff + value * 60_000);

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.stubGlobal("sessionStorage", undefined);
  document.hidden = false;
  mocks.lang = "pt-BR";
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("live room: the same minute for both players", () => {
  it("goes to the end when the page opens after the whole match", async () => {
    minutesLater(20);
    const { unmount } = await mountScreen(screen());
    expect(mocks.controller.skip).toHaveBeenCalledOnce();
    act(() => mocks.options!.onFinished(mocks.view));
    expect(onFinished).toHaveBeenCalledExactlyOnceWith(room.id);
    await unmount();
  });

  it("plays fast until it reaches the opponent, then normally", async () => {
    minutesLater(10);
    const { unmount, show } = await mountScreen(screen());
    expect(mocks.controller.setSpeed.mock.calls).toEqual([[8]]);
    // The room is read again every few seconds: the match goes on.
    await show(screen({ room: { ...room } }));
    expect(mocks.controller.dispose).not.toHaveBeenCalled();
    mocks.view!.time = 60 * 60;
    act(() => mocks.options!.onSnapshot(mocks.view));
    expect(mocks.controller.setSpeed.mock.calls).toEqual([[8], [1]]);
    expect(mocks.controller.skip).not.toHaveBeenCalled();
    await unmount();
  });

  it("starts at zero for who was in the room, and catches up after being hidden", async () => {
    minutesLater(60);
    const { unmount } = await mountScreen(screen({ lobbyAt: Date.now() - 4000 }));
    expect(mocks.controller.skip).not.toHaveBeenCalled();
    expect(mocks.controller.setSpeed).not.toHaveBeenCalled();
    document.hidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(mocks.controller.pause).toHaveBeenLastCalledWith(true);
    minutesLater(65);
    document.hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(mocks.controller.pause).toHaveBeenLastCalledWith(false);
    expect(mocks.controller.setSpeed).toHaveBeenLastCalledWith(8);
    await unmount();
  });

  it("catches up when a slow start leaves it behind a match in progress", async () => {
    minutesLater(0);
    const { unmount } = await mountScreen(screen());
    expect(mocks.controller.setSpeed).not.toHaveBeenCalled();
    minutesLater(5);
    act(() => mocks.options!.onSnapshot(mocks.view));
    expect(mocks.controller.setSpeed).toHaveBeenLastCalledWith(8);
    await unmount();
  });

  it("neither hurries nor ends a match of the match authority", async () => {
    minutesLater(20);
    const websocket = { ...room, settlement_authority: "websocket" };
    const { unmount } = await mountScreen(screen({ room: websocket }));
    act(() => mocks.options!.onFinished(mocks.view));
    expect(mocks.controller.skip).not.toHaveBeenCalled();
    expect(mocks.controller.setSpeed).not.toHaveBeenCalled();
    expect(onFinished).not.toHaveBeenCalled();
    await unmount();
  });
});

describe("live room: the conversation and the way out", () => {
  it.each([
    ["pt-BR", "Chat. Mensagens não lidas: 1"],
    ["en", "Chat. Unread messages: 1"],
    ["es", "Chat. Mensajes sin leer: 1"],
  ])("keeps the closed chat listening and counts what arrives: %s", async (lang, label) => {
    mocks.lang = lang;
    const { container, unmount } = await mountScreen(screen());
    const [panel] = container.all((node) => node.nodeName === "ASIDE");
    const [button] = container.all((node) => "aria-pressed" in node.attributes);
    expect(panel!.textContent).toBe("conversa");
    expect(panel!.attributes).toHaveProperty("hidden");
    await act(async () => mocks.opponentSays!());
    expect(button!.attributes["aria-label"]).toBe(label);
    expect(button!.textContent).toBe("Chat1");
    await act(async () => button!.props["onClick"]!());
    expect(panel!.attributes).not.toHaveProperty("hidden");
    expect(button!.attributes).not.toHaveProperty("aria-label");
    expect(mocks.opponentSays).toBeUndefined();
    await unmount();
  });

  it("offers a way out over the match only while the connection is lost", async () => {
    const { container, show, unmount } = await mountScreen(screen());
    const exits = () => container.all((node) => node.attributes["href"] === "/dashboard");
    expect(exits()).toHaveLength(0);
    await show(screen({ online: false }));
    expect(exits()).toHaveLength(1);
    // The notice is announced without the link in it.
    const [notice] = container.all((node) => node.attributes["aria-live"] === "assertive");
    expect(notice!.contains(exits()[0]!)).toBe(false);
    expect(exits()[0]!.parentNode!.contains(notice!)).toBe(true);
    await unmount();
  });
});
