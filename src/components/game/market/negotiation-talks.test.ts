import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import type { RealTarget } from "@/game/realMarket";
import type { CareerState } from "@/game/types";
import { I18nContext } from "@/i18n/context";

type Field = { value: number; onChange: (value: number) => void };
const dialog = vi.hoisted(() => ({
  slots: [] as unknown[],
  slot: 0,
  press: null as null | (() => void),
  fields: [] as { value: number; onChange: (value: number) => void }[],
}));

// There is no browser here: the state of the dialog is kept between drawings, in
// the order it asks for it. Emptying the slots is closing it and opening it again.
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  const slot = <T>(first: () => T) => {
    const at = dialog.slot++;
    if (!(at in dialog.slots)) dialog.slots[at] = first();
    return at;
  };
  return {
    ...react,
    useEffect: () => undefined,
    useRef: (first: unknown) => dialog.slots[slot(() => ({ current: first }))],
    useState: (first: unknown) => {
      const at = slot(() => (typeof first === "function" ? first() : first));
      const set = (next: unknown) => {
        dialog.slots[at] = typeof next === "function" ? next(dialog.slots[at]) : next;
      };
      return [dialog.slots[at], set];
    },
  };
});
vi.mock("@/components/game/dialog-life", () => ({
  useDialogLife: (close: () => void) => ({ open: true, close }),
}));
vi.mock("@/components/ui/dialog", () => {
  const Plain = ({ children }: { children?: ReactNode }) => createElement("div", null, children);
  return {
    Dialog: Plain,
    DialogContent: Plain,
    DialogDescription: Plain,
    DialogHeader: Plain,
    DialogTitle: Plain,
  };
});
vi.mock("@/components/ui/button", () => ({
  Button: ({ children, onClick }: { children: ReactNode; onClick: () => void }) => {
    dialog.press = onClick;
    return createElement("button", null, children);
  },
}));
vi.mock("@/components/game/RangeField", () => ({
  RangeField: (props: Field) => (dialog.fields.push(props), null),
}));

import { NegotiationDialog } from "./NegotiationDialog";

const target: RealTarget = {
  id: "conversa-1",
  name: "Rui Alves",
  age: 24,
  pos: "MF",
  ovr: 78,
  number: 8,
  nationality: null,
  photo: null,
  clubId: "pal",
};
const LEFT = "O empresário saiu da mesa";

const update = vi.fn((_next: CareerState) => true);
function draw(career: CareerState, who = target) {
  Object.assign(dialog, { slot: 0, press: null, fields: [] });
  return renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang: "pt-BR", setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(NegotiationDialog, { target: who, career, update, onClose: () => undefined }),
    ),
  );
}
function open(career: CareerState, who = target) {
  dialog.slots = [];
  return draw(career, who);
}
/** Offers a fee, in millions, and draws the answer. */
function offer(career: CareerState, fee: number) {
  draw(career);
  dialog.fields[0]!.onChange(fee);
  draw(career);
  dialog.press!();
  return draw(career);
}
function untilHeLeaves(career: CareerState) {
  let html = open(career);
  for (let i = 0; i < 12 && !html.includes(LEFT); i++) html = offer(career, 0.3);
  return html;
}

let career: CareerState;
let seed = 0;
beforeEach(() => {
  update.mockClear();
  const started = initCareer("bra", "fla", "Ana");
  // Each test talks in a career of its own.
  career = { ...started, world: { ...started.world!, seed: ++seed } };
});

describe("the talks with an agent", () => {
  it("stay broken off when the dialog is closed and opened again", () => {
    expect(untilHeLeaves(career)).toContain(LEFT);
    const again = open(career);
    expect(again).toContain(LEFT);
    expect(dialog.press).toBeNull();
  });

  it("keep the answers, the patience lost and the fee on the table", () => {
    open(career);
    const answered = offer(career, 0.3);
    const fee = dialog.fields[0]!.value;
    expect(open(career)).toBe(answered);
    expect(dialog.fields[0]!.value).toBe(fee);
  });

  it("start afresh in another round, with another player and in another career", () => {
    untilHeLeaves(career);
    expect(open({ ...career, round: career.round + 1 })).not.toContain(LEFT);
    expect(open(career, { ...target, id: "conversa-2" })).not.toContain(LEFT);
    const other = { ...career, world: { ...career.world!, seed: ++seed } };
    expect(open(other)).not.toContain(LEFT);
    expect(open(career)).toContain(LEFT);
  });
});
