import { expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";

vi.mock("react", async (original) =>
  (await import("./mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR", t: (key: string) => key }) }));
vi.mock("@/hooks/usePositionCodes", () => ({ usePositionCodes: () => ({}) }));
vi.mock("./dialog-life", () => ({ useDialogLife: () => ({ open: true }) }));

import { mount, textOf } from "./mounted.testing";
import { PlayerSheet } from "./PlayerSheet";

it("lists parts that add up to the level of today", () => {
  const career = initCareer("bra", "fla", "Ana");
  const id = career.lineup[4]!;
  // In great form, which the level of the newer rules does not count.
  const player = { ...career.players[id]!, form: 90 };
  const sheet = mount(PlayerSheet, { player, career, onClose: () => undefined })();
  const parts = sheet.find(
    ({ type }) => typeof type === "function" && (type as { name: string }).name === "LevelParts",
  )!;
  const rows = mount(parts.type, parts.props)()
    .filter(({ type }) => typeof type === "function")
    .map(({ props }) => Number(textOf(props["children"]).replace(",", ".").replace("+", "")));
  const total = rows.pop()!;
  expect(rows.length).toBeGreaterThan(2);
  expect(rows.reduce((sum, part) => sum + part, 0)).toBeCloseTo(total, 0);
});
