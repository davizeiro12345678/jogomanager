import { expect, it, vi } from "vitest";

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/i18n/context", () => ({ useT: () => ({ lang: "pt-BR" }) }));

import { mount, textOf } from "@/components/game/mounted.testing";
import { initCareer } from "@/game/career";
import type { CareerState } from "@/game/types";
import { squadMessages } from "@/i18n/squad-messages";
import { LineupEditor } from "./LineupEditor";

const base = initCareer("bra", "fla", "Ana");
const reserve = Object.values(base.players).find(
  (p) => p.clubId === base.clubId && p.pos === "MF" && !base.lineup.includes(p.id),
)!;

it("shows who would improve the team before any starter is chosen, and brings him in", () => {
  let saved: CareerState | undefined;
  const career = {
    ...base,
    players: { ...base.players, [reserve.id]: { ...reserve, ovr: 97, condition: 95 } },
  };
  const draw = mount(LineupEditor, {
    career,
    chosen: null,
    onChoose: () => undefined,
    update: (next: CareerState) => {
      saved = next;
      return true;
    },
    locked: false,
    words: squadMessages("pt-BR"),
  });
  const nodes = draw();
  expect(nodes.map((node) => textOf(node)).join(" ")).toMatch(/\+\d+ sobre /);
  const enter = nodes.find((node) =>
    String(node.props["aria-label"] ?? "").startsWith(`Colocar ${reserve.name} no lugar`),
  )!;
  (enter.props["onClick"] as (event: { timeStamp: number }) => void)({ timeStamp: 10_000 });
  expect(saved!.lineup).toContain(reserve.id);
});
