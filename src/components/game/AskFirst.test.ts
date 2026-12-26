import { type ComponentProps, createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

type Press = { children: ReactNode; onClick: () => void; variant?: string; autoFocus?: boolean };
const screen = vi.hoisted(() => ({
  slots: [] as unknown[],
  slot: 0,
  buttons: [] as { text: string; press: () => void; variant?: string; focused: boolean }[],
}));

// There is no browser here: the state is kept between drawings, in the order it is asked for.
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  const slot = (first: unknown) => {
    const at = screen.slot++;
    if (!(at in screen.slots)) screen.slots[at] = first;
    return at;
  };
  return {
    ...react,
    useRef: (first: unknown) => screen.slots[slot({ current: first })],
    useState: (first: unknown) => {
      const at = slot(first);
      return [screen.slots[at], (next: unknown) => void (screen.slots[at] = next)];
    },
  };
});
vi.mock("@/components/ui/button", () => ({
  Button: ({ children, onClick, variant, autoFocus }: Press) => {
    const text = [children].flat(9).find((child) => typeof child === "string") as string;
    screen.buttons.push({ text, press: onClick, variant: variant!, focused: !!autoFocus });
    return createElement("button", null, children);
  },
}));

import { AskFirst } from "./AskFirst";

let clock = 1000;
const sell = vi.fn();
function draw(more: Partial<ComponentProps<typeof AskFirst>> = {}) {
  Object.assign(screen, { slot: 0, buttons: [] });
  return renderToStaticMarkup(
    createElement(AskFirst, {
      label: "Sell",
      question: "Sell him?",
      yes: "Yes, sell",
      no: "Keep",
      onYes: sell,
      ...more,
    }),
  );
}
const press = (text: string) => screen.buttons.find((button) => button.text === text)!.press();

beforeEach(() => {
  screen.slots = [];
  sell.mockClear();
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  vi.stubGlobal("document", { activeElement: null });
});
afterEach(() => void vi.unstubAllGlobals());

it("does not take the second tap of a double tap for an answer", () => {
  draw();
  press("Sell");
  draw();
  clock += 180;
  press("Yes, sell");
  expect(sell).not.toHaveBeenCalled();
  expect(draw()).toContain("Sell him?");

  clock += 600;
  press("Yes, sell");
  expect(sell).toHaveBeenCalledOnce();
  expect(draw()).not.toContain("Sell him?");
});

it("puts the question before the answers and the focus on the safe one", () => {
  draw({ detail: "This cannot be undone." });
  press("Sell");
  const html = draw({ detail: "This cannot be undone." });
  expect(html.indexOf("Sell him?")).toBeLessThan(html.indexOf("This cannot be undone."));
  expect(html.indexOf("This cannot be undone.")).toBeLessThan(html.indexOf("<button"));
  expect(screen.buttons.filter((button) => button.focused).map(({ text }) => text)).toEqual([
    "Keep",
  ]);
});

it("changes nothing when the answer is no, and takes the focus back", () => {
  draw();
  press("Sell");
  draw();
  clock += 600;
  press("Keep");
  draw();
  expect(sell).not.toHaveBeenCalled();
  expect(screen.buttons).toMatchObject([{ text: "Sell", focused: true }]);
});

it("keeps its look for the pages that already use it", () => {
  draw();
  expect(screen.buttons[0]!.variant).toBe("ghost");
  press("Sell");
  draw();
  expect(screen.buttons.map(({ variant }) => variant)).toEqual(["destructive", "outline"]);
});

it("does not ask while a save is on its way", () => {
  draw({ disabled: true });
  press("Sell");
  expect(draw({ disabled: true })).not.toContain("Sell him?");
});
