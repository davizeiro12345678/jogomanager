import { expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import { autoSeason } from "@/game/autoplay";

vi.mock("react", async (original) =>
  (await import("../mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("./desk-hooks", () => ({ useElementWidth: () => [() => undefined, 720] }));

import { mount } from "../mounted.testing";
import SeasonRaceCard from "./SeasonRaceCard";

const career = autoSeason(initCareer("bra", "fla", "Ana"), 6).state;

function chart() {
  const draw = mount(SeasonRaceCard, { career });
  const find = (type: string) => draw().find((node) => node.type === type)!;
  const point = (type: string, pointerType: string, clientX: number, clientY: number) => {
    const { props } = find("svg");
    const on = {
      pointermove: "onPointerMove",
      pointerdown: "onPointerDown",
      pointerleave: "onPointerLeave",
    };
    (props[on[type as keyof typeof on]] as (event: unknown) => void)({
      type,
      pointerType,
      clientX,
      clientY,
      currentTarget: {
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 720, height: 302 }),
      },
    });
  };
  return {
    point,
    round: () => find("input").props["value"],
    slide: (value: number) =>
      (find("input").props["onChange"] as (event: unknown) => void)({ target: { value } }),
    rival: () => draw().filter((node) => node.type === "g" && node.props["data-picked"]).length,
  };
}

it("keeps what a finger chose after it leaves the screen", () => {
  const race = chart();
  // The first or the last place: one of the two is always somebody else's.
  race.point("pointerdown", "touch", 30, 16);
  if (!race.rival()) race.point("pointerdown", "touch", 30, 276);
  race.point("pointerleave", "touch", 30, 276);
  expect(race.round()).toBe(1);
  expect(race.rival()).toBe(1);
});

it("gives the round of the slider back when the mouse only passed by", () => {
  const race = chart();
  const last = race.round();
  race.slide(2);
  race.point("pointermove", "mouse", 668, 20);
  expect(race.round()).toBe(last);
  race.point("pointerleave", "mouse", 668, 20);
  expect(race.round()).toBe(2);
});

it("follows the slider even with the mouse left over the chart", () => {
  const race = chart();
  race.point("pointermove", "mouse", 668, 20);
  race.slide(2);
  expect(race.round()).toBe(2);
});
