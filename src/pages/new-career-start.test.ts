import { beforeEach, expect, it, vi } from "vitest";

/** One mounted page: its states keep their place between renders. */
const cells = vi.hoisted(() => ({ list: [] as unknown[], at: 0 }));
vi.mock("@/hooks/useSandboxSlot", () => ({ useSandboxSlot: () => false }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => {
    const at = cells.at++;
    if (!(at in cells.list))
      cells.list[at] = typeof initial === "function" ? (initial as () => unknown)() : initial;
    const set = (next: unknown) => {
      cells.list[at] =
        typeof next === "function" ? (next as (now: unknown) => unknown)(cells.list[at]) : next;
    };
    return [cells.list[at], set];
  },
  useRef: (current: unknown) => (cells.list[cells.at++] ??= { current }),
  useMemo: (make: () => unknown) => make(),
  useDeferredValue: (value: unknown) => value,
  useEffect: () => undefined,
}));
vi.mock("@tanstack/react-router", () => ({ Link: "a", useNavigate: () => vi.fn() }));
vi.mock("@/i18n/context", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/components/game/cinematic/cinematic-loading", () => ({
  useCinematicPreload: () => undefined,
}));
type Build = (tools: Record<string, unknown>) => unknown;
const start = vi.hoisted(() => vi.fn(async (_build: Build) => true));
const account = vi.hoisted(() => ({ signedIn: null as boolean | null }));
vi.mock("@/hooks/useCareerStart", () => ({
  preloadCareerOpening: () => undefined,
  useCareerStart: () => ({
    ...account,
    start,
    status: "empty",
    allowed: true,
    setReplace: () => undefined,
    clearFailure: () => undefined,
  }),
}));

const leagues = vi.hoisted(() => ({ state: "ready", retry: vi.fn() }));
vi.mock("@/hooks/useMoreLeagues", () => ({ useMoreLeagues: () => leagues }));

import { LeagueOptions } from "@/components/game/creation-parts";
import { CreationSteps } from "@/components/game/CreationSteps";
import { Button } from "@/components/ui/button";
import { ErrorPanel, SkeletonRows } from "@/components/ui/content-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { managerCreationMessages } from "@/i18n/manager-creation-messages";
import { NewClubPage } from "./clube.novo";
import { NewCareer } from "./new";

type Node = { type: unknown; props: Record<string, unknown> };
/** Every element the page itself writes, without drawing the components inside. */
function elements(page: () => unknown): Node[] {
  cells.at = 0;
  const found: Node[] = [];
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== "object" || !("props" in node)) return;
    found.push(node as Node);
    visit((node as Node).props["children"]);
  };
  visit(page());
  return found;
}
const call = (node: Node | undefined, handler: string, ...args: unknown[]) =>
  (node!.props[handler] as (...args: unknown[]) => unknown)(...args);
const goTo = (page: () => unknown, step: number) =>
  call(
    elements(page).find((node) => node.type === CreationSteps),
    "onSelect",
    step,
  );
const next = (page: () => unknown) =>
  elements(page)
    .filter((node) => node.type === Button)
    .find((node) => node.props["className"] === "creation-next");

beforeEach(() => {
  cells.list = [];
  account.signedIn = null;
  start.mockClear();
});

it("tells who has an account where the career goes, and does not ask them to sign in", () => {
  const words = managerCreationMessages("pt-BR");
  const page = () => {
    const nodes = elements(NewCareer);
    return {
      signIn: nodes.some((node) => node.props["to"] === "/auth"),
      note: nodes.find((node) => node.props["className"] === "career-create-save-note")!.props[
        "children"
      ],
    };
  };
  // While the account is not known, the page keeps what the server drew.
  expect(page()).toEqual({ signIn: true, note: words.guest });
  account.signedIn = false;
  expect(page()).toEqual({ signIn: true, note: words.guest });
  account.signedIn = true;
  expect(page()).toEqual({ signIn: false, note: words.account });
});

it("goes back to the name instead of starting with one that is not allowed", () => {
  const nameField = () =>
    elements(NewCareer).find(
      (node) =>
        node.type === Field && node.props["label"] === managerCreationMessages("pt-BR").name,
    );
  goTo(NewCareer, 3);
  const clubs = elements(NewCareer).filter((node) => node.props["aria-pressed"] !== undefined);
  call(
    clubs.find((node) => node.props["onClick"]),
    "onClick",
  );
  goTo(NewCareer, 0);
  call(
    elements(NewCareer).find((node) => node.type === Input),
    "onChange",
    { target: { value: "Caralho FC" } },
  );
  goTo(NewCareer, 3);
  call(next(NewCareer), "onClick");
  expect(start).not.toHaveBeenCalled();
  expect(nameField()?.props["error"]).toBe(managerCreationMessages("pt-BR").nameBlocked);

  call(
    elements(NewCareer).find((node) => node.type === Input),
    "onChange",
    { target: { value: "Ana" } },
  );
  goTo(NewCareer, 3);
  call(next(NewCareer), "onClick");
  expect(start).toHaveBeenCalledTimes(1);
});

it("sends the created club with the career it founds", async () => {
  goTo(NewClubPage, 5);
  call(next(NewClubPage), "onClick");
  const build = start.mock.calls[0]![0];
  const career = build({
    startWorldForNewCareer: () => "world",
    initCareer: (leagueId: string, clubId: string) => ({ leagueId, clubId }),
  }) as { clubId: string; createdClub: { id: string; leagueId: string } };
  expect(career.createdClub).toMatchObject({ id: career.clubId, leagueId: "bra" });
});

it("shows no league before all of them are here, and lets the player ask again", () => {
  const shown = () => elements(NewCareer).map((node) => node.type);
  try {
    goTo(NewCareer, 3);
    expect(shown()).toContain(LeagueOptions);
    leagues.state = "loading";
    expect(shown()).toContain(SkeletonRows);
    expect(shown()).not.toContain(LeagueOptions);
    leagues.state = "failed";
    expect(shown()).not.toContain(LeagueOptions);
    call(
      elements(NewCareer).find((node) => node.type === ErrorPanel),
      "onRetry",
    );
    expect(leagues.retry).toHaveBeenCalledOnce();
  } finally {
    leagues.state = "ready";
  }
});
