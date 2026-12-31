import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import type { CareerState } from "@/game/types";

const net = vi.hoisted(() => ({ now: {} as Record<string, unknown>, asked: null as unknown }));

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("@tanstack/react-query", async (original) => ({
  ...(await original<typeof import("@tanstack/react-query")>()),
  useQuery: (options: unknown) => ((net.asked = options), { refetch: () => undefined, ...net.now }),
}));

import { mount, press, textOf } from "@/components/game/mounted.testing";
import { Button } from "@/components/ui/button";
import { MarketSearch } from "./MarketSearch";

const base = initCareer("bra", "fla", "Ana");
const row = { id: "real-9", name: "Rui Alves", age: 24, pos: "MF", ovr: 78, clubId: "pal" };
const show = (career: CareerState = base) =>
  mount(MarketSearch, { career, opensIn: null, onPick: () => undefined });
const words = (career?: CareerState) => show(career)().map(textOf).join("\n");

beforeEach(() => {
  net.now = { data: undefined, isFetching: false, isError: false, isPaused: false };
});

describe("the search of the market", () => {
  it("does not take a missing connection for an empty market", () => {
    net.now["isPaused"] = true;
    expect(words()).toContain("Tentar novamente");
    expect(words()).not.toContain("Nenhum jogador encontrado");
  });

  it("offers again someone signed before who is no longer here", () => {
    net.now["data"] = { rows: [row], hasMore: false };
    expect(words({ ...base, transferredIn: ["real-9"] })).toContain("Rui Alves");
  });

  it("keeps the pressed button and the list while the next page arrives", () => {
    net.now["data"] = { rows: [row], hasMore: true };
    const draw = show();
    const next = () => draw().find((n) => n.type === Button && textOf(n) === "Próxima")!;
    press(next());
    net.now["isFetching"] = true;
    // Loading, not disabled: a disabled button loses the keyboard.
    expect(next().props).toMatchObject({ loading: true });
    expect(next().props["disabled"]).toBeFalsy();
    const { placeholderData: keep, queryKey } = net.asked as {
      placeholderData: (data: unknown, query: unknown) => unknown;
      queryKey: [string, Record<string, unknown>];
    };
    const query = (more: object) => ({ queryKey: ["market", { ...queryKey[1], ...more }] });
    expect(keep("list", query({ page: 0 }))).toBe("list");
    // Another search does not show the answer of the last one.
    expect(keep("list", query({ page: 0, pos: "GK" }))).toBeUndefined();
  });

  it("says that the next page did not come when the connection falls", () => {
    net.now = { ...net.now, isPaused: true, isPlaceholderData: true };
    net.now["data"] = { rows: [row], hasMore: true };
    const draw = show();
    const page = () => draw().map(textOf).join("\n");
    expect(page()).toContain("Tentar novamente");
    press(draw().find((n) => n.type === Button && textOf(n) === "Próxima")!);
    expect(page()).toContain("Página 1");
  });

  it("does not turn past the ends of the list", () => {
    net.now["data"] = { rows: [row], hasMore: false };
    const draw = show();
    expect(draw().some((n) => n.type === Button && textOf(n) === "Próxima")).toBe(false);
  });
});
