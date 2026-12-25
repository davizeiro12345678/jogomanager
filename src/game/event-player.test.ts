import { expect, it } from "vitest";

import { eventPlayer, eventTeam } from "./event-player";
import { buildTeamSetup } from "./quickMatch";
import { MatchSim } from "./sim";

it("names who scored, saved or shot", () => {
  expect(eventPlayer({ type: "goal", text: "GOL! Bruno Henrique marca para o FLA!" })).toBe(
    "Bruno Henrique",
  );
  expect(eventPlayer({ type: "save", text: "J. Silva faz a defesa em chute de Pedro." })).toBe(
    "J. Silva",
  );
  expect(eventPlayer({ type: "shot", text: "Pedro cabeceia para fora." })).toBe("Pedro");
});

it("names nobody when the sentence has no player of its own", () => {
  const goal = "GOL CONTRA! O FLA é beneficiado pelo desvio da defesa.";
  expect(eventPlayer({ type: "goal", text: goal })).toBeUndefined();
  expect(eventPlayer({ type: "goal", text: "GOL! O atacante marca para o FLA!" })).toBeUndefined();
  expect(eventPlayer({ type: "foul", text: "Falta de Pedro sobre Léo." })).toBeUndefined();
});

it("gives a save to the club of the keeper", () => {
  expect(eventTeam({ type: "save", side: "home" })).toBe("away");
  expect(eventTeam({ type: "save", side: "away" })).toBe("home");
  expect(eventTeam({ type: "shot", side: "away" })).toBe("away");
  expect(eventTeam({ type: "kickoff", side: "neutral" })).toBe("home");
});

it("finds a player of the match in every save and every shot off target", () => {
  const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "narrated-names");
  for (let step = 0; !sim.finished && step < 20_000; step++) sim.step(0.5);
  const names = new Set([...sim.players, ...sim.subsOut].map((player) => player.name));
  const told = sim.events.filter(
    ({ type, text }) => type === "save" || (type === "shot" && text.endsWith("para fora.")),
  );
  expect(told.length).toBeGreaterThan(0);
  for (const event of told) {
    expect(names, event.text).toContain(eventPlayer(event));
    const teamMates = [...sim.players, ...sim.subsOut].filter(
      ({ side }) => side === eventTeam(event),
    );
    expect(
      teamMates.map(({ name }) => name),
      event.text,
    ).toContain(eventPlayer(event));
  }
});
