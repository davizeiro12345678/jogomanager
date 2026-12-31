import { expect, it } from "vitest";

import { initCareer } from "./career";
import { setAttrDeltas } from "./attributes";
import { DRILLS, drillFatigue, runDrill } from "./training-drills";
import { takeJob } from "./career-jobs";

it("gera um relatório de treino individual e deltas detalhados determinísticos", () => {
  const state = { ...initCareer("bra", "fla", "Treino"), trainingIntensity: 1 as const };
  setAttrDeltas({});
  const first = runDrill(state, "posse");
  setAttrDeltas({});
  const second = runDrill(state, "posse");

  expect(first.drillsByRound?.["1-1"]).toBe("posse");
  expect(first.trainingReports?.[0]).toMatchObject({ drillId: "posse", load: 4 });
  expect(first.attrDeltas).toEqual(second.attrDeltas);
  expect(first.trainingReports).toEqual(second.trainingReports);
});

it("não reaplica um exercício já realizado na mesma rodada", () => {
  const state = initCareer("bra", "fla", "Treino");
  const completed = runDrill(state, "linha");

  expect(runDrill(completed, "finalizacao")).toBe(completed);
});

it("preserva atletas externos e registra evolução detalhada ao longo de sessões", () => {
  let state = initCareer("bra", "fla", "Treino");
  const outsider = { ...Object.values(state.players)[0]!, id: "outsider", clubId: "bot" };
  state = { ...state, players: { ...state.players, [outsider.id]: outsider } };
  for (let round = 1; round <= 10; round++) state = runDrill({ ...state, round }, "posse");
  expect(state.players[outsider.id]).toEqual(outsider);
  expect(Object.keys(state.attrDeltas ?? {}).length).toBeGreaterThan(0);
  expect(state.trainingReports?.[0]?.recovery).toBeGreaterThanOrEqual(0);
  expect(state.trainingReports?.[0]?.recovery).toBeLessThanOrEqual(100);
});

it("keeps news ids unique when the new club trains in the same round number", () => {
  const before = runDrill(initCareer("bra", "fla", "Teste"), "posse");
  const job = {
    id: "job-pal",
    clubId: "pal",
    leagueId: "bra",
    season: before.season,
    round: before.round,
    expiresRound: before.round + 4,
    budget: 20,
    objective: 4,
  };
  const after = runDrill(takeJob({ ...before, jobOffers: [job] }, job.id), "posse");
  const ids = after.news.map((item) => item.id);
  expect(new Set(ids).size).toBe(ids.length);
});

it("announces the wear it then applies, at every intensity", () => {
  for (const trainingIntensity of [0, 1, 2] as const) {
    const state = { ...initCareer("bra", "fla", "Ana"), trainingIntensity };
    for (const drill of DRILLS)
      expect(runDrill(state, drill.id).trainingReports![0]!.load).toBe(
        Math.round(drillFatigue(drill, trainingIntensity)),
      );
  }
});
