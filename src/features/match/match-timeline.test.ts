import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { resultMatch, WorkerMatchView } from "@/game/live-match";
import { buildTeamSetup } from "@/game/quickMatch";
import { MatchSim } from "@/game/sim";
import { Scoreboard } from "./MatchHud";
import { snapshot } from "./types";

it("marks every goal and dismissal of the match on the scoreboard", () => {
  const [home, away] = [buildTeamSetup("fla"), buildTeamSetup("pal")];
  const view = new WorkerMatchView(home, away);
  for (let round = 1; view.scorers.length < 2; round += 1) {
    const sim = new MatchSim(home, away, `fla-${round}`, { rulesRevision: 2 });
    while (!sim.finished) sim.step(1 / 30, 6);
    if (sim.scorers.length >= 2) view.apply(resultMatch(sim, 1));
  }
  const html = renderToStaticMarkup(
    createElement(Scoreboard, {
      homeId: "fla",
      awayId: "pal",
      snap: snapshot(view),
      paused: false,
    }),
  );
  expect(html.match(/background:var\(--match-ink, white\)/g)).toHaveLength(view.scorers.length);
});

it("reads the career narration by the number of the event, not by the length of the log", () => {
  const page = readFileSync(new URL("../../pages/match.tsx", import.meta.url), "utf8");
  expect(page).toContain("unreadMatchEvents(sim.events, sim.eventSeq, narrCursorRef.current)");
  // The log stops growing at 80 lines, and a cursor made of its length stops with it.
  expect(page).not.toContain("sim.events.length");
});
