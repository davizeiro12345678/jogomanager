import { expect, it, vi } from "vitest";

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/i18n/context", () => ({ useT: () => ({ lang: "pt-BR" }) }));

import { type Drawn, mount } from "@/components/game/mounted.testing";
import { initCareer } from "@/game/career";
import SquadMapCard from "./SquadMapCard";

it("keeps the player who was pressed while the mouse crosses the others", () => {
  const career = initCareer("bra", "fla", "Ana");
  const players = Object.values(career.players).filter((p) => p.clubId === career.clubId);
  const draw = mount(SquadMapCard, { players, starters: career.lineup, onOpen: () => undefined });
  const people = () => draw().filter((node: Drawn) => "onPointerEnter" in node.props);
  // The chosen one is drawn last, so people are told apart by name.
  const name = (node: Drawn | undefined) => String(node!.props["aria-label"]);
  const pressed = () => name(people().find((node) => node.props["aria-pressed"] === true));
  const [first, second] = people()
    .filter((node) => node.props["aria-pressed"] !== true)
    .map(name);
  const act = (who: string, event: "onPointerEnter" | "onClick") =>
    (people().find((node) => name(node) === who)!.props[event] as (event: object) => void)({
      pointerType: "mouse",
    });

  act(first!, "onPointerEnter");
  expect(pressed()).toBe(first);
  act(first!, "onClick");
  act(second!, "onPointerEnter");
  expect(pressed()).toBe(first);
  // Pressed again, he lets the mouse look around.
  act(first!, "onClick");
  act(second!, "onPointerEnter");
  expect(pressed()).toBe(second);
});
