import { beforeEach, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";

const now = vi.hoisted(() => ({
  pending: false,
  failed: undefined as { key: string } | undefined,
  asked: vi.fn(),
}));

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({ career: initCareer("bra", "fla", "Ana"), isLoading: false }),
}));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("@tanstack/react-query", async (original) => ({
  ...(await original<typeof import("@tanstack/react-query")>()),
  useMutation: () => ({
    mutate: now.asked,
    isPending: now.pending,
    isError: Boolean(now.failed),
    variables: now.failed,
    error: new Error("offline"),
  }),
}));

import { mount, type Drawn } from "@/components/game/mounted.testing";
import { AssistentePage } from "./assistente";

const kept = new Map<string, string>();
const part = (drawn: Drawn[], name: string) =>
  drawn.find((node) => typeof node.type === "function" && node.type.name === name)!;
const tools = () => {
  const { type, props } = part(mount(AssistentePage, {})(), "AssistantTools");
  return mount(type, props);
};
const press = (drawn: Drawn[]) => {
  const card = drawn.find((node) => node.props["title"] === "Entrevista coletiva")!;
  return card.props as { onAsk: () => void; tool: { answer: string | null; error: unknown } };
};
const typed = (drawn: Drawn[]) => drawn.find((node) => node.props["maxLength"] === 400)!.props;

beforeEach(() => {
  kept.clear();
  now.asked.mockReset();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  });
});

it("brings the answer back after leaving, and does not pay for it twice", () => {
  const draw = tools();
  const ask = (text: string) => {
    (typed(draw())["onChange"] as (event: unknown) => void)({ target: { value: text } });
    press(draw()).onAsk();
  };
  ask("E o clássico?");
  expect(now.asked).toHaveBeenCalledOnce();
  const { key } = now.asked.mock.calls[0]![0] as { key: string };
  kept.set(key, "Vamos para ganhar.");

  const back = tools();
  expect(typed(back())["value"]).toBe("E o clássico?");
  expect(press(back()).tool.answer).toBe("Vamos para ganhar.");

  ask("E a tabela?");
  ask("E o clássico?");
  expect(now.asked).toHaveBeenCalledTimes(2);
  // The question about the table failed: that says nothing about this answer.
  now.failed = now.asked.mock.calls[1]![0] as { key: string };
  expect(press(draw()).tool.error).toBeNull();
  now.failed = undefined;
  expect(press(draw()).tool.answer).toBe("Vamos para ganhar.");
});

it("shows the newest message of the conversation", () => {
  const { type, props } = part(tools()(), "AssistantChat");
  const box = { scrollTop: 0, scrollHeight: 900 };
  const draw = mount(type, props, (drawn) => {
    const log = drawn.find((node) => node.props["role"] === "log")!;
    (log.props["ref"] as { current: unknown }).current = box;
  });
  draw();
  box.scrollTop = 0;
  now.pending = true;
  draw();
  now.pending = false;
  expect(box.scrollTop).toBe(900);
});
