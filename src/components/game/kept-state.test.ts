import { expect, it, vi } from "vitest";

vi.mock("react", async (original) =>
  (await import("./mounted.testing")).mountedReact(await original()),
);

import { useKeptState } from "./kept-state";
import { mount } from "./mounted.testing";

const open = (name: string) => {
  const draw = mount(() => {
    const [value, keep] = useKeptState(name, "all");
    return { type: "p", props: { value, keep } };
  }, {});
  return () => draw()[0]!.props as { value: string; keep: (next: string) => void };
};

it("finds the same filter after leaving the page and coming back", () => {
  const before = open("news");
  before().keep("market");
  expect(before().value).toBe("market");
  expect(open("news")().value).toBe("market");
  expect(open("squad")().value).toBe("all");
});
