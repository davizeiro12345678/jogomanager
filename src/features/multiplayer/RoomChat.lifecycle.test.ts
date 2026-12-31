import { act, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installTestDom, mountScreen } from "./test-dom";

const userId = "00000000-0000-4000-8000-000000000001";
const rival = "00000000-0000-4000-8000-000000000002";
type Status = (status: string) => void;
type Listener = (message: { payload: unknown }) => void;
const mocks = vi.hoisted(() => ({
  lang: "pt",
  membership: vi.fn(),
  subscribe: vi.fn<(onStatus: (status: string) => void) => void>(),
  on: vi.fn<(type: string, filter: object, listen: (m: { payload: unknown }) => void) => void>(),
  remove: vi.fn<() => Promise<void>>(),
}));
vi.mock("@/i18n/provider", () => ({
  useT: () => ({ t: (key: string) => key, lang: mocks.lang }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: userId } } }) },
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        or: () => query,
        in: () => query,
        maybeSingle: mocks.membership,
      };
      return query;
    },
    realtime: { setAuth: async () => {} },
    channel: () => ({
      on: (...args: Parameters<typeof mocks.on>) => {
        mocks.on(...args);
        return { subscribe: mocks.subscribe };
      },
    }),
    removeChannel: mocks.remove,
  },
}));
const { page } = installTestDom();
import { RoomChat } from "./RoomChat";

let rooms = 0;
let roomId: string;
const pass = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const notify = (status: string) =>
  act(async () => (mocks.subscribe.mock.calls.at(-1)![0] as Status)(status));
const say = (senderId: string, text: string, id: string = crypto.randomUUID()) =>
  act(async () =>
    (mocks.on.mock.calls.at(-1)![2] as Listener)({
      payload: { id, text, senderId, createdAt: new Date().toISOString() },
    }),
  );
async function openChat(onOpponentMessage?: () => void) {
  const chat = () => createElement(RoomChat, { roomId, userId, onOpponentMessage });
  const screen = await mountScreen(chat());
  await pass();
  return screen;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  mocks.lang = "pt";
  roomId = `10000000-0000-4000-8000-00000000000${++rooms % 10}`;
  mocks.membership.mockImplementation(async () => ({
    data: { id: roomId, host_id: userId, guest_id: rival, status: "ready" },
  }));
});
afterEach(() => vi.useRealTimers());

describe("private chat subscription cleanup", () => {
  it.each(["CHANNEL_ERROR", "TIMED_OUT", "CLOSED", "unmount"])(
    "removes the channel once after %s even when unsubscribe emits CLOSED",
    async (reason) => {
      const { unmount } = await openChat();
      expect(mocks.subscribe).toHaveBeenCalledOnce();
      const status = mocks.subscribe.mock.calls[0]![0];
      mocks.remove.mockImplementationOnce(async () => status("CLOSED"));

      await notify("SUBSCRIBED");
      if (reason === "unmount") await unmount();
      else await act(async () => status(reason));
      await act(async () => status("CLOSED"));
      if (reason !== "unmount") await unmount();
      expect(mocks.remove).toHaveBeenCalledOnce();
      // Nothing joins again after the player left.
      await pass(60_000);
      expect(mocks.subscribe).toHaveBeenCalledOnce();
    },
  );
});

describe("private chat after a lost connection", () => {
  it("joins again by itself, more slowly each time, and keeps the conversation", async () => {
    const { container, unmount } = await openChat();
    await notify("SUBSCRIBED");
    await say(rival, "vou ter que sair");
    await notify("CHANNEL_ERROR");
    await pass(1000);
    expect(mocks.subscribe).toHaveBeenCalledTimes(2);
    await notify("CHANNEL_ERROR");
    await pass(1000);
    expect(mocks.subscribe).toHaveBeenCalledTimes(2);
    await pass(1000);
    expect(mocks.subscribe).toHaveBeenCalledTimes(3);
    expect(container.textContent).toContain("vou ter que sair");
    await notify("SUBSCRIBED");
    await notify("TIMED_OUT");
    await pass(1000);
    expect(mocks.subscribe).toHaveBeenCalledTimes(4);
    await unmount();
  });

  it("does not wait when the browser says the internet is back", async () => {
    const { unmount } = await openChat();
    for (let drop = 0; drop < 3; drop++) {
      await notify("CLOSED");
      await act(async () => page.dispatchEvent(new Event("online")));
      expect(mocks.subscribe).toHaveBeenCalledTimes(drop + 2);
    }
    await act(async () => page.dispatchEvent(new Event("online")));
    expect(mocks.subscribe).toHaveBeenCalledTimes(4);
    await unmount();
  });

  it("joins the new channel only after the old one is gone", async () => {
    let gone!: () => void;
    mocks.remove.mockReturnValueOnce(new Promise((resolve) => (gone = resolve)));
    const { unmount } = await openChat();
    await notify("CHANNEL_ERROR");
    await pass(5000);
    expect(mocks.subscribe).toHaveBeenCalledOnce();
    await act(async () => gone());
    expect(mocks.subscribe).toHaveBeenCalledTimes(2);
    await unmount();
  });

  it("tries again after a failed check, but not after a refusal", async () => {
    mocks.membership.mockResolvedValueOnce({ data: null, error: { message: "Failed to fetch" } });
    mocks.membership.mockResolvedValueOnce({ data: null, error: null });
    const { container, unmount } = await openChat();
    await pass(1000);
    expect(mocks.membership).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("não está disponível");
    await pass(60_000);
    expect(mocks.membership).toHaveBeenCalledTimes(2);
    expect(mocks.subscribe).not.toHaveBeenCalled();
    await unmount();
  });
});

describe("private chat conversation", () => {
  it("follows the player from the waiting room to the match, in the same room only", async () => {
    const waiting = await openChat();
    await say(rival, "boa sorte");
    await waiting.unmount();
    const match = await openChat();
    expect(match.container.textContent).toContain("boa sorte");
    await match.unmount();
    roomId = roomId.replace("10000000", "20000000");
    const other = await openChat();
    expect(other.container.textContent).not.toContain("boa sorte");
    await other.unmount();
  });

  it("tells about each new message of the opponent, unless they are hidden", async () => {
    const heard = vi.fn();
    const { container, unmount } = await openChat(heard);
    await say(userId, "minha");
    expect(heard).not.toHaveBeenCalled();
    const id = crypto.randomUUID();
    await say(rival, "oi", id);
    await say(rival, "oi", id);
    expect(heard).toHaveBeenCalledOnce();
    const [hide] = container.all((node) => node.textContent === "Ocultar");
    await act(async () => hide!.props["onClick"]!());
    await say(rival, "outra");
    expect(heard).toHaveBeenCalledOnce();
    await unmount();
    // Still hidden when the match starts.
    const match = await openChat(heard);
    expect(match.container.textContent).not.toContain("outra");
    await match.unmount();
  });

  it.each([
    ["pt", "outra aba"],
    ["en", "new tab"],
    ["es", "otra pestaña"],
  ])("opens the report in another tab and says so: %s", (lang, words) => {
    mocks.lang = lang;
    const html = renderToStaticMarkup(createElement(RoomChat, { roomId, userId }));
    const link = html.match(/<a [^>]*>/)![0];
    expect(link).toContain(`href="/contato?reportRoom=${roomId}"`);
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener"');
    expect(link).toMatch(new RegExp(`aria-label="[^"]*${words}`));
  });
});
