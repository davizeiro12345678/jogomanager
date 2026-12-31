import { defaultFilter } from "cmdk";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import type { CareerState } from "@/game/types";
import { translate } from "@/i18n";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";

type Item = { value: string; keywords?: string[]; children: string };
const palette = vi.hoisted(() => ({ items: [] as unknown[] }));

vi.mock("@/components/ui/command", () => {
  const Through = ({ children }: { children?: ReactNode }) => children;
  return {
    CommandDialog: Through,
    CommandGroup: Through,
    CommandList: Through,
    CommandEmpty: () => null,
    CommandInput: () => null,
    CommandItem: (props: unknown) => (palette.items.push(props), null),
  };
});
vi.mock("@/components/ui/dialog", () => ({
  Dialog: () => null,
  DialogContent: () => null,
  DialogDescription: () => null,
  DialogHeader: () => null,
  DialogTitle: () => null,
  DialogTrigger: () => null,
}));
vi.mock("@/hooks/useCareer", async (original) => ({
  ...(await original<typeof import("@/hooks/useCareer")>()),
  useSignedIn: () => false,
  useCareer: () => ({ sync: "local" }),
}));
vi.mock("@/hooks/useAuthUserId", () => ({ useAuthUserId: () => null }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useNavigate: () => vi.fn(),
  useLocation: ({ select }: { select: (location: { pathname: string }) => unknown }) =>
    select({ pathname: "/chat" }),
  Link: ({ children, to }: { children: ReactNode; to: string }) =>
    createElement("a", { href: to }, children),
}));

import { GameShell } from "./GameShell";

const draw = (career: CareerState | null, lang: Lang = "pt-BR") =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      {
        value: { lang, setLang: () => undefined, t: (key) => translate(lang, key), dir: "ltr" },
      },
      createElement(GameShell, { career, children: "página" }),
    ),
  );

beforeEach(() => {
  palette.items = [];
});

it("speaks of a career saved on this device only to who has one", () => {
  expect(draw(null)).not.toContain("career-save-note");
  expect(draw(initCareer("bra", "fla", "Ana"))).toContain("career-save-note");
});

describe("the quick search", () => {
  it.each([
    ["tatica", "/tactics"],
    ["táticas", "/tactics"],
    ["financas", "/finances"],
    ["noticias", "/news"],
    ["estatisticas", "/stats"],
  ])("finds by %j the page %s", (typed, to) => {
    draw(null);
    const found = (palette.items as Item[])
      .map((item) => [defaultFilter!(item.value, typed, item.keywords), item.value] as const)
      .filter(([score]) => score > 0)
      .sort(([one], [other]) => other - one);
    expect(found[0]?.[1]).toContain(to);
  });

  it("still finds nothing for what is not there", () => {
    draw(null);
    for (const item of palette.items as Item[])
      expect(defaultFilter!(item.value, "xyzw", item.keywords)).toBe(0);
  });
});
