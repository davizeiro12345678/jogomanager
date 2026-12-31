import { beforeEach, describe, expect, it, vi } from "vitest";

import { chatPanelMessages } from "@/i18n/chat-panel-messages";
import { mount, press, settled, textOf, type Drawn } from "./mounted.testing";

type Row = { id: string; user_id: string; body: string; created_at: string };
type Answer = { data: Row[] | null; error: unknown };

const room = vi.hoisted(() => ({
  read: null as unknown as () => Promise<unknown>,
  arrive: null as unknown as (payload: { new: unknown }) => void,
  status: null as unknown as (status: string) => void,
  success: vi.fn(),
}));

vi.mock("react", async (original) =>
  (await import("./mounted.testing")).mountedReact(await original()),
);
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: room.success } }));
vi.mock("@/hooks/useCareer", () => ({ useSignedIn: () => true }));
vi.mock("@/i18n/provider", () => ({ useT: () => ({ t: (key: string) => key, lang: "pt-BR" }) }));
vi.mock("@/lib/chat.functions", () => ({ sendChatMessage: vi.fn() }));
vi.mock("@/lib/community.functions", () => ({ reportChatMessage: vi.fn() }));
vi.mock("./screen-kit", () => ({
  EmptyState: () => null,
  ErrorPanel: () => null,
  SkeletonRows: () => null,
}));
vi.mock("@/integrations/supabase/client", () => {
  const query = {
    select: () => query,
    eq: () => query,
    order: () => query,
    limit: () => room.read(),
  };
  const channel = {
    on: (_: unknown, __: unknown, arrive: typeof room.arrive) => ((room.arrive = arrive), channel),
    subscribe: (status: typeof room.status) => ((room.status = status), channel),
  };
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: "me" } } } }) },
    from: () => query,
    channel: () => channel,
    removeChannel: async () => undefined,
  };
  return { supabase: client, getConfiguredSupabaseClient: () => client };
});

import { ChatPanel } from "./ChatPanel";
import { ErrorPanel } from "./screen-kit";

const words = chatPanelMessages("pt-BR");
const BLOCKED = "manager3d.chat.blockedUsers";
const row = (id: string, minute: number, user_id = "ana"): Row => ({
  id,
  user_id,
  body: `mensagem ${id}`,
  created_at: `2026-12-30T10:0${minute}:00+00:00`,
});
const [a, b, c] = [row("A", 1), row("B", 2, "bia"), row("C", 3)];
/** The server answers from the newest to the oldest. */
const rows = (...list: Row[]): Answer => ({ data: [...list].reverse(), error: null });
const messages = (drawn: Drawn[]) =>
  drawn.filter((node) => node.type === "li").map((node) => /mensagem \w/.exec(textOf(node))![0]);
const button = (drawn: Drawn[], label: string) =>
  drawn.find((node) => "onClick" in node.props && textOf(node) === label);

let stored: Map<string, string>;
beforeEach(() => {
  vi.clearAllMocks();
  stored = new Map();
  const localStorage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  };
  vi.stubGlobal("window", { localStorage });
});

async function open(first: Answer) {
  room.read = async () => first;
  const draw = mount(ChatPanel, {});
  draw();
  await settled();
  return draw;
}

describe("the chat after the connection drops", () => {
  it("reads again what was sent meanwhile, and keeps what arrives during the reading", async () => {
    const draw = await open(rows(a));
    room.status("SUBSCRIBED");
    await settled();
    room.status("CHANNEL_ERROR");
    expect(messages(draw())).toEqual(["mensagem A"]);

    let answer!: (value: Answer) => void;
    room.read = () => new Promise<Answer>((resolve) => (answer = resolve));
    room.status("SUBSCRIBED");
    room.arrive({ new: c });
    answer(rows(a, b));
    await settled();
    expect(messages(draw())).toEqual(["mensagem A", "mensagem B", "mensagem C"]);

    // Read once more, now with the message in the answer too: it is still there once.
    room.read = async () => rows(a, b, c);
    room.status("SUBSCRIBED");
    await settled();
    expect(messages(draw())).toEqual(["mensagem A", "mensagem B", "mensagem C"]);
  });

  it("keeps the list when the new reading fails, and says so when there was none", async () => {
    const failed: Answer = { data: null, error: new Error("offline") };
    const draw = await open(rows(a));
    room.read = async () => failed;
    room.status("SUBSCRIBED");
    await settled();
    expect(messages(draw())).toEqual(["mensagem A"]);

    const empty = await open(failed);
    expect(empty().some((node) => node.type === ErrorPanel)).toBe(true);
  });
});

describe("blocking somebody in the chat", () => {
  const blockFirst = async () => {
    const draw = await open(rows(a, b));
    expect(textOf(draw())).not.toContain("Usuários bloqueados");
    press(button(draw(), words.block));
    return draw;
  };

  // The match opens the chat over the page, where a press on the notice does not arrive.
  it("can be undone at once, inside the panel", async () => {
    const draw = await blockFirst();
    expect(messages(draw())).toEqual(["mensagem B"]);
    expect(room.success).toHaveBeenCalledWith(words.blockedUser);
    press(button(draw(), "Desfazer"));
    expect(messages(draw())).toEqual(["mensagem A", "mensagem B"]);
    expect(stored.get(BLOCKED)).toBe("[]");
    expect(textOf(draw())).not.toContain(words.blockedUser);
    expect(button(draw(), "Desfazer")).toBeUndefined();
  });

  it("can be undone later, from the room", async () => {
    const draw = await blockFirst();
    expect(textOf(draw())).toContain("Usuários bloqueados: 1");
    press(button(draw(), "Desbloquear todos"));
    expect(messages(draw())).toEqual(["mensagem A", "mensagem B"]);
    expect(stored.get(BLOCKED)).toBe("[]");
    expect(textOf(draw())).not.toContain("Usuários bloqueados");
  });
});
