import type { KeyboardEvent } from "react";
import { describe, expect, it, vi } from "vitest";

import { openInsteadOfChoosing } from "./open-list";

function pressKey(key: string, { open = false, picker = true, altKey = false } = {}) {
  const list = { matches: () => open, showPicker: picker ? vi.fn() : undefined };
  const event = { key, altKey, currentTarget: list, preventDefault: vi.fn() };
  openInsteadOfChoosing(event as unknown as KeyboardEvent<HTMLSelectElement>);
  return { opened: list.showPicker?.mock.calls.length ?? 0, stopped: event.preventDefault };
}

describe("a list that acts on the first choice", () => {
  it.each(["ArrowDown", "ArrowUp", "PageDown", "Home", "End", "r"])(
    "opens with %s and leaves the first name alone",
    (key) => {
      const { opened, stopped } = pressKey(key);
      expect(opened).toBe(1);
      expect(stopped).toHaveBeenCalledOnce();
    },
  );

  it.each(["Tab", "Enter", " ", "Escape"])("leaves %s to the browser", (key) => {
    const { opened, stopped } = pressKey(key);
    expect(opened).toBe(0);
    expect(stopped).not.toHaveBeenCalled();
  });

  it("does not get in the way of an open list, of Alt or of an old browser", () => {
    expect(pressKey("ArrowDown", { open: true }).stopped).not.toHaveBeenCalled();
    expect(pressKey("ArrowDown", { altKey: true }).stopped).not.toHaveBeenCalled();
    expect(pressKey("ArrowDown", { picker: false }).stopped).not.toHaveBeenCalled();
  });
});
