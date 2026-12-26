import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import { I18nContext } from "@/i18n/context";

const said = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast: said }));

import { changeCareer, focusTitle, useCareerChange } from "./career-change";

const career = initCareer("bra", "fla", "Ana");
const richer = { ...career, round: career.round + 1 };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

/** A page with one block, and what took the focus. */
function page(tagName = "H2") {
  const title = { tagName, tabIndex: 0, focus: vi.fn() };
  const block = { tagName: "SECTION", tabIndex: 0, focus: vi.fn(), querySelector: () => title };
  vi.stubGlobal("document", { getElementById: (id: string) => (id === "offers" ? block : null) });
  return { title, block };
}

describe("a change with no way back", () => {
  it("is applied once and kept", () => {
    const update = vi.fn(() => true);
    expect(changeCareer(career, { apply: () => richer, refused: "no" }, update, "wait")).toBeNull();
    expect(update.mock.calls).toEqual([[richer]]);
  });

  it("says why the rules refused it, and saves nothing", () => {
    const update = vi.fn(() => true);
    expect(changeCareer(career, { apply: (c) => c, refused: "no" }, update, "wait")).toBe("no");
    expect(update).not.toHaveBeenCalled();
  });

  it("asks to wait while another save is on its way", () => {
    const answer = changeCareer(
      career,
      { apply: () => richer, refused: "no" },
      () => false,
      "wait",
    );
    expect(answer).toBe("wait");
  });
});

describe("the focus after it", () => {
  it("goes to the title of the block, which only the page can focus", () => {
    const { title } = page();
    focusTitle("offers");
    expect(title.focus).toHaveBeenCalledOnce();
    expect(title.tabIndex).toBe(-1);
  });

  it("leaves a summary in the order of the keyboard", () => {
    const { title } = page("SUMMARY");
    focusTitle("offers");
    expect(title.focus).toHaveBeenCalledOnce();
    expect(title.tabIndex).toBe(0);
  });

  it("does not break when the block is gone", () => {
    page();
    expect(() => focusTitle("gone")).not.toThrow();
  });

  it("moves only when the change was kept", () => {
    const { title } = page();
    let change!: ReturnType<typeof useCareerChange>;
    renderToStaticMarkup(
      createElement(
        I18nContext.Provider,
        { value: { lang: "pt-BR", setLang: () => undefined, t: (key) => key, dir: "ltr" } },
        createElement(() => {
          change = useCareerChange(() => true);
          return null;
        }),
      ),
    );
    const sale = { refused: "no", done: "sold", focus: "offers" };
    expect(change(career, { ...sale, apply: (c) => c })).toBe(false);
    expect(title.focus).not.toHaveBeenCalled();
    expect(said.error).toHaveBeenCalledWith("no");

    expect(change(career, { ...sale, apply: () => richer })).toBe(true);
    expect(title.focus).toHaveBeenCalledOnce();
    expect(said.success).toHaveBeenCalledWith("sold");
  });
});
