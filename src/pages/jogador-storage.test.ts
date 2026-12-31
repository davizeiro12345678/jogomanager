import { createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";

const page = vi.hoisted(() => ({
  athlete: {} as Record<string, unknown>,
  navigate: vi.fn(),
  cells: null as unknown[] | null,
  at: 0,
}));
/** The creation page is called by itself, so that its button can be pressed. */
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  const useState = (initial: unknown) => {
    if (!page.cells) return react.useState(initial);
    const { cells } = page;
    const at = page.at++;
    if (!(at in cells))
      cells[at] = typeof initial === "function" ? (initial as () => unknown)() : initial;
    const set = (next: unknown) => {
      cells[at] =
        typeof next === "function" ? (next as (now: unknown) => unknown)(cells[at]) : next;
    };
    return [cells[at], set];
  };
  return {
    ...react,
    useState,
    useRef: (current: unknown) =>
      page.cells ? (page.cells[page.at++] ??= { current }) : react.useRef(current),
    useMemo: (make: () => unknown, deps: unknown[]) =>
      page.cells ? make() : react.useMemo(make, deps),
  };
});
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children?: ReactNode }) => createElement("a", null, children),
  getRouteApi: () => ({ useSearch: () => ({ slot: 1 }) }),
  useNavigate: () => page.navigate,
}));
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/hooks/useAthlete", () => ({ useAthlete: () => page.athlete }));

import { createAthlete } from "@/game/player-career/engine";
import { athleteCreationMessages } from "@/i18n/athlete-creation-messages";
import { athletePanelMessages } from "@/i18n/athlete-panel-messages";
import { CreateAthletePage } from "./jogador.novo";
import { AthletePanelPage } from "./jogador.painel";

const athlete = () =>
  createAthlete(
    {
      slot: 1,
      name: "Rafa Lima",
      nickname: "",
      nation: "Brasil",
      hometown: "Recife",
      position: "ATA",
      foot: "direito",
      heightCm: 180,
      build: "atletico",
      personality: "profissional",
      origin: "base",
      appearance: { skin: 0, hair: 0, hairColor: 0, beard: 0, boots: 0 },
      shirtNumber: 9,
      clubId: "fla",
    },
    1000,
  );

beforeEach(() => {
  page.cells = null;
  page.navigate.mockClear();
});

it("says in the panel that the last progress is not stored, before anything about the account", () => {
  const text = athletePanelMessages("pt-BR");
  page.athlete = { state: athlete(), saveFailed: false, syncError: true, syncConflict: false };
  const stored = renderToStaticMarkup(createElement(AthletePanelPage));
  expect(stored).toContain(text.syncPending);
  expect(stored).not.toContain(text.saveFailed);
  page.athlete = { ...page.athlete, saveFailed: true };
  const lost = renderToStaticMarkup(createElement(AthletePanelPage));
  expect(lost).toContain(text.saveFailed);
  // That sentence says the progress is stored on this device.
  expect(lost).not.toContain(text.syncPending);
});

type Element = { type: unknown; props: Record<string, unknown> };
function elements(root: ReactNode): Element[] {
  const found: Element[] = [];
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!isValidElement(node)) return;
    found.push(node as unknown as Element);
    visit((node.props as Record<string, unknown>)["children"]);
  };
  visit(root);
  return found;
}

it("stays on the creation page when the new athlete could not be stored", () => {
  const text = athleteCreationMessages("pt-BR");
  const commit = vi.fn(() => false);
  page.athlete = { state: null, commit };
  page.cells = [];
  const draw = () => {
    page.at = 0;
    const form = elements(CreateAthletePage()).find((node) => typeof node.type === "function")!;
    return elements((form.type as (props: unknown) => ReactNode)(form.props));
  };
  const press = (className: string) =>
    (
      draw().find((node) => node.props["className"] === className)!.props["onClick"] as () => void
    )();
  const nameField = draw().find((node) => node.props["maxLength"] === 40)!;
  (nameField.props["onChange"] as (event: unknown) => void)({ target: { value: "Rafa Lima" } });
  press("creation-next");
  press("creation-next");
  press("creation-next");
  expect(commit).toHaveBeenCalledTimes(1);
  expect(page.navigate).not.toHaveBeenCalled();
  expect(draw().find((node) => node.props["role"] === "alert")?.props["children"]).toBe(
    text.notStored,
  );

  commit.mockReturnValue(true);
  press("creation-next");
  expect(commit).toHaveBeenCalledTimes(2);
  expect(page.navigate).toHaveBeenCalledTimes(1);
});
