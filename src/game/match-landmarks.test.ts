import { beforeAll, describe, expect, it } from "vitest";

import { goalMoments } from "@/components/ui/special-moment-rules";
import { resultMatch, snapshotMatch, WorkerMatchView } from "./live-match";
import { fullMatchLog, goalSentence } from "./match-landmarks";
import { buildTeamSetup } from "./quickMatch";
import { MatchSim } from "./sim";

/** A career match read by the screen every `ticks`, or skipped after the first reading. */
function watch(seed: string, options: ConstructorParameters<typeof MatchSim>[3], skip = false) {
  const home = buildTeamSetup("fla", "4-3-3", 2, 1, { cpu: false });
  const away = buildTeamSetup("pal");
  const sim = new MatchSim(home, away, seed, options);
  const view = new WorkerMatchView(home, away);
  const cards = new Set<string>();
  let sequence = 0;
  const read = () => {
    view.apply(sim.finished ? resultMatch(sim, ++sequence) : snapshotMatch(sim, ++sequence));
    if (!sim.finished) expect(view.scorers).toEqual(sim.scorers);
    const goals = view.scorers.filter((goal) => goal.side === "home");
    for (const { id, late } of goalMoments({
      goals,
      minute: view.minute(),
      finished: view.finished,
      name: "Flamengo",
    }))
      if (!late) cards.add(id);
  };
  read();
  for (let tick = 1; !sim.finished; tick += 1) {
    sim.step(1 / 30, 6);
    if (sim.finished || (!skip && tick % 3 === 0)) read();
  }
  return { sim, view, cards };
}

const goalsOf = (view: WorkerMatchView) =>
  view.landmarks.filter(({ type }) => type === "goal").map(({ minute, side }) => [minute, side]);

describe("a career match with more events than the log keeps", () => {
  let game: ReturnType<typeof watch>;
  beforeAll(() => {
    // The first match of the season with goals on both halves of the log.
    for (let round = 1; ; round += 1) {
      game = watch(`fla-${round}`, { rulesRevision: 2 });
      const { sim } = game;
      const logged = sim.events.filter(({ type }) => type === "goal").length;
      if (sim.lastEventId > 80 && sim.stats.home.goals > 0 && logged < sim.scorers.length) return;
    }
  });

  it("keeps every goal and dismissal until the end", () => {
    const { sim, view } = game;
    expect(goalsOf(view)).toEqual(sim.scorers.map(({ minute, side }) => [minute, side]));
    expect(view.landmarks.filter(({ type }) => type === "red")).toHaveLength(
      sim.stats.home.red + sim.stats.away.red,
    );
  });

  it("tells each home goal on a card while the match is on", () => {
    expect(game.cards.size).toBe(game.sim.stats.home.goals);
  });

  it("puts in the report what the log dropped, once and in order", () => {
    const { view } = game;
    const log = fullMatchLog(view.landmarks, view.events, view.eventSeq);
    expect(log.filter(({ type }) => type === "goal")).toHaveLength(view.scorers.length);
    expect(log.slice(-view.events.length)).toEqual(view.events);
    const early = log.slice(0, -view.events.length).map(({ minute }) => minute);
    expect(early).toEqual([...early].sort((a, b) => a - b));
  });

  it("completes the list from the result when a skip outran the screen", () => {
    const { sim } = game;
    const { view } = watch(sim.matchSeed, { rulesRevision: 2 }, true);
    expect(goalsOf(view)).toEqual(sim.scorers.map(({ minute, side }) => [minute, side]));
    expect(
      fullMatchLog(view.landmarks, view.events, view.eventSeq)
        .filter(({ type }) => type === "goal")
        .map(({ text }) => text),
    ).toEqual(sim.scorers.map(({ name, side }) => goalSentence(name, sim[side].short)));
  });
});

it("reads an own goal the way the match lists it", () => {
  const [home, away] = [buildTeamSetup("fla"), buildTeamSetup("pal")];
  const sim = new MatchSim(home, away, "own-goal", {
    rulesRevision: 2,
    contactPhysicsRevision: 10,
  });
  const view = new WorkerMatchView(home, away);
  sim.scoreGoal("away", null, 0, 0, 0, false, "foot", true);
  view.apply(snapshotMatch(sim, 1));
  expect(view.scorers).toEqual([{ minute: 0, side: "away", name: "Gol contra" }]);
  expect(view.scorers).toEqual(sim.scorers);
});
