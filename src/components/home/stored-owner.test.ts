import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import type { CareerState } from "@/game/types";
import { mount, textOf, type Drawn } from "@/components/game/mounted.testing";

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@tanstack/react-router", () => ({
  Await: () => null,
  Link: () => null,
  getRouteApi: () => ({ useLoaderData: () => ({ leagues: [] }) }),
  lazyRouteComponent: () => Object.assign(() => null, { preload: () => undefined }),
}));
vi.mock("@/i18n/opening-page", () => ({
  expectPart: () => undefined,
  expectWords: () => undefined,
}));
vi.mock("@/i18n/page-messages", async (original) => ({
  ...(await original<typeof import("@/i18n/page-messages")>()),
  usePageMessages: (page: { pt: unknown }) => page.pt,
}));

import { FootballHome } from "./FootballHome";
import { hasStoredCareer, storedOwner } from "./stored-owner";

const SESSION = "sb-projeto-auth-token";
const session = JSON.stringify({ access_token: "x", user: { id: "conta/1" } });
const ACCOUNT = "manager3d.career.v2.account-conta%2F1";
const GUEST = "manager3d.career.v2.guest";
const save = (clubId: string): CareerState => initCareer("bra", clubId, "Ana");

let stored: Map<string, string>;
const localStorage = {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => void stored.set(key, value),
  removeItem: (key: string) => void stored.delete(key),
};
beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://projeto.supabase.co");
  vi.stubGlobal("window", { localStorage });
  vi.stubGlobal("localStorage", localStorage);
  stored = new Map();
});

describe("whose career the home page speaks of", () => {
  it("is the account of the stored session, and a broken one is nobody's", () => {
    expect(storedOwner(localStorage)).toBeNull();
    for (const broken of ["{", "null", "{}", '{"user":{"id":7}}', '{"user":{"id":""}}']) {
      stored.set(SESSION, broken);
      expect(storedOwner(localStorage)).toBeNull();
    }
    stored.set(SESSION, session);
    expect(storedOwner(localStorage)).toBe("conta/1");
    vi.stubEnv("VITE_SUPABASE_URL", "");
    expect(storedOwner(localStorage)).toBeNull();
  });

  it("never takes the guest's career for the account's", () => {
    stored.set(GUEST, "{}");
    expect(hasStoredCareer(localStorage, null)).toBe(true);
    expect(hasStoredCareer(localStorage, "conta/1")).toBe(false);
    stored.set(ACCOUNT, "{}");
    expect(hasStoredCareer(localStorage, "conta/1")).toBe(true);
    stored = new Map([["manager3d.career.v1", "{}"]]);
    expect(hasStoredCareer(localStorage, null)).toBe(true);
  });
});

describe("the home page", () => {
  const to = (drawn: Drawn[], className: string) =>
    drawn.find((node) => node.props["className"] === className)?.props["to"];
  const text = (drawn: Drawn[]) => textOf(drawn[0]);
  const nav = (drawn: Drawn[]) => {
    const { type, props } = drawn.find((node) => "hasCareer" in node.props)!;
    return mount(type, props)();
  };

  it("goes on with the career of the account, not with the guest's", async () => {
    stored = new Map([
      [SESSION, session],
      [ACCOUNT, JSON.stringify(save("pal"))],
      [GUEST, JSON.stringify(save("fla"))],
    ]);
    const draw = mount(FootballHome, {});
    draw();
    await vi.waitFor(() => expect(to(draw(), "home-resume")).toBe("/dashboard"));
    const resume = draw().find((node) => node.props["className"] === "home-resume");
    expect(textOf(resume)).toMatch(/^Palmeiras/);
  });

  it("leads into the game, without naming the guest's club, when the account's is elsewhere", async () => {
    stored = new Map([
      [SESSION, session],
      [GUEST, JSON.stringify(save("fla"))],
    ]);
    const draw = mount(FootballHome, {});
    draw();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(to(draw(), "home-resume")).toBeUndefined();
    expect(to(draw(), "home-button")).toBe("/dashboard");
    expect(text(draw())).toContain("Continuar minha carreira");
    expect(to(nav(draw()), "home-button home-nav-cta")).toBe("/dashboard");
    expect([...draw(), ...nav(draw())].some((node) => node.props["to"] === "/auth")).toBe(false);
  });

  it("still invites a visitor to start and to sign in", () => {
    const draw = mount(FootballHome, {});
    draw();
    expect(to(draw(), "home-button")).toBe("/new");
    expect(to(nav(draw()), "home-button home-nav-cta")).toBe("/new");
    for (const drawn of [draw(), nav(draw())])
      expect(drawn.some((node) => node.props["to"] === "/auth")).toBe(true);
  });
});
