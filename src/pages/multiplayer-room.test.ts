import { act, createElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { installTestDom, mountScreen } from "@/features/multiplayer/test-dom";

type Props = { onFinished: (id: string) => void; finished?: boolean; lobbyAt?: number };
const mocks = vi.hoisted(() => ({
  room: {} as Record<string, unknown>,
  live: null as unknown,
  waiting: null as unknown,
  update: null as unknown,
  online: true,
}));
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("@/hooks/useAuthUserId", () => ({ useAuthUserId: () => "guest" }));
vi.mock("@/hooks/useOnline", () => ({ useOnline: () => mocks.online }));
vi.mock("@/i18n/provider", () => ({ useT: () => ({ t: (key: string) => key, lang: "pt-BR" }) }));
vi.mock("@/features/multiplayer/MatchmakingPanel", () => ({ MatchmakingPanel: () => null }));
vi.mock("@/features/multiplayer/LiveRoom", () => ({
  LiveRoom: (props: unknown) => {
    mocks.live = props;
    return "PARTIDA";
  },
}));
vi.mock("@/features/multiplayer/WaitingRoom", () => ({
  WaitingRoom: (props: unknown) => {
    mocks.waiting = props;
    return "SALA";
  },
}));
vi.mock("@/integrations/supabase/client", () => {
  const supabase = {
    from: () => {
      let open = false;
      const query: Record<string, unknown> = {
        eq: (_column: string, value: unknown) => ((open ||= value === "open"), query),
        maybeSingle: async () => ({ data: mocks.room, error: null }),
        then: (done: (value: unknown) => unknown) =>
          Promise.resolve({ data: open ? [] : [mocks.room], error: null }).then(done),
      };
      for (const name of ["select", "is", "or", "order", "limit"]) query[name] = () => query;
      return query;
    },
    channel: () => {
      const channel = {
        on: (_type: string, _filter: object, listen: unknown) => ((mocks.update = listen), channel),
        subscribe: () => channel,
      };
      return channel;
    },
    removeChannel: async () => undefined,
  };
  return { supabase, getConfiguredSupabaseClient: () => supabase };
});
installTestDom();
import { MultiplayerPage } from "./multiplayer";

const row = (status: string) => ({
  id: "room",
  code: "ABCD2345",
  host_id: "host",
  guest_id: "guest",
  host_club: "alfa",
  guest_club: "beta",
  server_seeded: true,
  status,
  updated_at: "2026-12-30T20:00:00.000Z",
});
const receive = (status: string) =>
  act(async () => {
    mocks.room = row(status);
    (mocks.update as (payload: unknown) => void)({ new: mocks.room });
  });

beforeEach(() => {
  mocks.online = true;
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
});
afterEach(() => vi.useRealTimers());

it("waits for the score of a finished match, even if the room goes back to live", async () => {
  mocks.room = row("live");
  const { container, show, unmount } = await mountScreen(createElement(MultiplayerPage));
  await vi.waitFor(() => act(async () => expect(container.textContent).toBe("PARTIDA")));
  // Opened after the kick-off: only the server's time says when that was.
  expect((mocks.live as Props).lobbyAt).toBe(0);
  await act(async () => (mocks.live as Props).onFinished("room"));
  await vi.waitFor(() => act(async () => expect(container.textContent).toContain("SALA")));
  for (const status of ["settling", "live"]) {
    await receive(status);
    expect(container.textContent).toContain("SALA");
    expect((mocks.waiting as Props).finished).toBe(true);
  }
  // Losing the internet now must not open the match again either.
  mocks.online = false;
  await show(createElement(MultiplayerPage));
  expect(container.textContent).not.toContain("PARTIDA");
  await unmount();
});

it("remembers having seen the room before the kick-off", async () => {
  mocks.room = row("ready");
  const before = Date.now();
  const { container, unmount } = await mountScreen(createElement(MultiplayerPage));
  await vi.waitFor(() => act(async () => expect(container.textContent).toContain("SALA")));
  await receive("live");
  expect(container.textContent).toBe("PARTIDA");
  expect((mocks.live as Props).lobbyAt).toBeGreaterThanOrEqual(before);
  await unmount();
});
