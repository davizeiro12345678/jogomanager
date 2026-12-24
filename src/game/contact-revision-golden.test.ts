import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { ContactPhysicsRevision } from "./match-execution-contract";
import { buildTeamSetup } from "./quickMatch";
import { createRapierBallAuthority } from "./rapier-ball-authority";
import { MATCH_SIMULATION_STEP, MATCH_SIMULATION_TICK_LIMIT, MatchSim } from "./sim";

/**
 * Saved replays and server attestations re-run old contact revisions, so their
 * full-match outcome is frozen. A changed value here means an old replay no
 * longer plays back; gate the new behaviour behind a new revision instead of
 * updating the table.
 *
 * Revisions 5 and 6 agree on this seed. They only differ when a block and the
 * touchline fall in one tick, which contact-v6-touchline.test.ts covers directly.
 */
const COMPAT: [ContactPhysicsRevision | undefined, string][] = [
  [undefined, "8d5a41bbee00c02c"],
  [2, "5d78c23678a9ab70"],
  [3, "1668821022704486"],
  [4, "b2e58a33d953fd37"],
  [5, "123091bf209a6c16"],
  [6, "123091bf209a6c16"],
  [7, "1a11e40fb21ae673"],
  [8, "74b86a0929dec2f0"],
  [9, "eba7f9b89c7a039f"],
];
const RAPIER: [ContactPhysicsRevision | undefined, string][] = [
  [undefined, "a3e1a3527f9a69ed"],
  [2, "9d08fe51a8420599"],
  [9, "e0210026c410d825"],
];

/** What a viewer or the server can observe, so an unrelated new field is not a break. */
function fingerprint(sim: MatchSim): string {
  const players = sim.players.map((p) => [p.id, p.x, p.z, p.vx, p.vz, p.stamina, p.goals]);
  return createHash("sha256")
    .update(
      JSON.stringify([
        sim.time,
        sim.phase,
        sim.rnd.state(),
        sim.ball,
        sim.stats,
        sim.events,
        sim.shotMap,
        players,
      ]),
    )
    .digest("hex")
    .slice(0, 16);
}

async function play(
  seed: string,
  contactPhysicsRevision: ContactPhysicsRevision | undefined,
  rapier: boolean,
) {
  const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), seed, {
    rulesRevision: 2,
    contactPhysicsRevision,
  });
  try {
    if (rapier) sim.setBallPhysicsAuthority(await createRapierBallAuthority());
    for (let tick = 0; !sim.finished && tick < MATCH_SIMULATION_TICK_LIMIT; tick += 1)
      sim.step(MATCH_SIMULATION_STEP, 6);
    expect(sim.finished).toBe(true);
    return fingerprint(sim);
  } finally {
    sim.dispose();
  }
}

describe("frozen contact physics revisions", () => {
  it.each(COMPAT)(
    "revision %s keeps its full-match result",
    async (revision, golden) => {
      expect(await play("golden-3", revision, false)).toBe(golden);
    },
    60_000,
  );

  it.each(RAPIER)(
    "revision %s keeps its full-match result under Rapier",
    async (revision, golden) => {
      expect(await play("golden-1", revision, true)).toBe(golden);
    },
    60_000,
  );
});
