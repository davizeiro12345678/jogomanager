import { createElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import { careerMatchEligibilityInput, getMatchEligibilityFailure } from "@/game/match-eligibility";
import type { CareerState } from "@/game/types";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";

const state = vi.hoisted(() => ({
  career: null as unknown,
  settling: null as unknown,
  isLoading: false,
  saving: false,
  sync: "local",
}));
const update = vi.hoisted(() => vi.fn((_next: unknown) => true));

vi.mock("@/hooks/useCareer", () => ({ useCareer: () => ({ ...state, update }) }));
vi.mock("@/lib/onboarding-progress", () => ({ useMarkOnboardingVisit: () => undefined }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) =>
    createElement("a", { href: to }, children),
}));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));

import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { TacticsPage } from "./tactics";

type Props = Record<string, unknown> & { children?: ReactNode };

/** Every element a component drew, without a browser to press them in. */
function drawn(node: ReactNode): ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap(drawn);
  if (!isValidElement<Props>(node)) return [];
  return [node, ...drawn(node.props.children)];
}

function open(component: () => ReactNode, lang: Lang = "pt-BR") {
  let elements: ReactElement<Props>[] = [];
  const Page = () => {
    const tree = component();
    elements = drawn(tree);
    return tree;
  };
  const html = renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(Page),
    ),
  );
  return { html, elements };
}

/** Presses one option of the group of formations, as the page set it up. */
function pressFormation(name: string) {
  const group = open(TacticsPage).elements.find(
    ({ type, props }) => type === ChoiceGroup && props["label"] === "Formação",
  )!;
  const buttons = open(() => ChoiceGroup(group.props as never)).elements.filter(
    ({ type }) => type === "button",
  );
  const index = (group.props["options"] as { value: string }[]).findIndex((o) => o.value === name);
  (buttons[index]!.props["onClick"] as () => void)();
}

const canPlay = (career: CareerState) =>
  getMatchEligibilityFailure(careerMatchEligibilityInput(career)) === null;

let career: CareerState;
beforeEach(() => {
  update.mockClear();
  career = initCareer("bra", "fla", "Ana");
  Object.assign(state, { career, settling: null, isLoading: false, saving: false });
});

describe("a line-up that cannot play", () => {
  it("is rebuilt by pressing the formation that is already chosen", () => {
    state.career = { ...career, lineup: career.lineup.slice(1) };
    pressFormation(career.tactics.formation);
    expect(update).toHaveBeenCalledTimes(1);
    const next = update.mock.calls[0]![0] as CareerState;
    expect(next.lineup).toHaveLength(11);
    expect(next.tactics.formation).toBe(career.tactics.formation);
    expect(canPlay(next)).toBe(true);
  });

  it("is left alone when it can play: the same press changes nothing", () => {
    pressFormation(career.tactics.formation);
    expect(update).not.toHaveBeenCalled();
  });

  it.each([
    ["pt-BR", "Escolha 11 titulares", "Montar a escalação"],
    ["en", "Choose 11 starters", "Set the line-up"],
    ["es", "Elige 11 titulares", "Armar la alineación"],
  ] as const)("says so in %s, with a button that sets it", (lang, why, set) => {
    expect(open(TacticsPage, lang).html).not.toContain(set);
    state.career = { ...career, lineup: career.lineup.slice(1) };
    const { html, elements } = open(TacticsPage, lang);
    expect(html).toContain(why);
    const button = elements.find(
      ({ props }) => props.children === set && typeof props["onClick"] === "function",
    )!;
    (button.props["onClick"] as () => void)();
    expect(canPlay(update.mock.calls[0]![0] as CareerState)).toBe(true);
  });

  it("sends the coach to the market when the squad has nobody left to put in", () => {
    const players = Object.fromEntries(
      Object.entries(career.players).map(([id, p]) => [
        id,
        p.pos === "GK" ? { ...p, injuryWeeks: 3 } : p,
      ]),
    );
    state.career = { ...career, players };
    const { html } = open(TacticsPage);
    expect(html).not.toContain("Montar a escalação");
    expect(html).toContain('href="/transfers"');
  });
});
