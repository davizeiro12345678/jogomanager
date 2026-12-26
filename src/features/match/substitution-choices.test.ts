import { expect, it } from "vitest";

import { snapshotMatch, WorkerMatchView } from "@/game/live-match";
import { buildTeamSetup } from "@/game/quickMatch";
import { MatchSim } from "@/game/sim";
import { substitutionChoices } from "./substitution-choices";

it("offers only changes the match accepts", () => {
  const home = buildTeamSetup("fla", "4-3-3", 2, 1, { cpu: false });
  const away = buildTeamSetup("pal");
  const bench = [...home.bench!];
  const sim = new MatchSim(home, away, "choices", { rulesRevision: 2 });
  const view = new WorkerMatchView(home, away);
  let sequence = 0;
  const choices = () => {
    view.apply(snapshotMatch(sim, ++sequence));
    return substitutionChoices(view, "home", [...bench, undefined]);
  };

  const start = choices();
  expect(start.onPitch).toHaveLength(11);
  const fit = start.benchAvailable.filter(({ pos }) => pos !== "GK");
  expect(fit.length).toBeGreaterThan(2);
  const [first, second] = [fit[0]!, fit[1]!];

  const starter = start.onPitch.find(({ pos }) => pos === "FW")!;
  expect(sim.substitute("home", starter.pid, first)).toBe(true);
  expect(choices().benchAvailable).not.toContain(first);
  expect(sim.substitute("home", first.id, second)).toBe(true);
  // He came off, so he is not on the pitch, and he cannot come back either.
  const after = choices();
  expect(after.benchAvailable).not.toContain(first);
  expect(after.benchAvailable).not.toContain(second);
  expect(sim.substitute("home", second.id, first)).toBe(false);

  const dismissed = sim.players.find((p) => p.side === "home" && p.pos === "DF")!;
  sim.sendOff(dismissed, "entrada violenta");
  expect(choices().onPitch.map(({ pid }) => pid)).not.toContain(dismissed.pid);
  expect(sim.substitute("home", dismissed.pid, fit[2]!)).toBe(false);
});
