import { describe, expect, it } from "vitest";

import { CUTSCENES } from "@/content/cutscenes";
import { halfTimePlan } from "@/game/ai-halftime";
import { advanceRound, initCareer } from "@/game/career";
import { acceptOffer, resign, takeJob } from "@/game/career-jobs";
import {
  applyInterviewDecision,
  recordLegacyInterview,
  recordWorldTransition,
  worldFor,
} from "@/game/career-world";
import { applyChoiceEffect } from "@/game/choice-effects";
import { selectCareerCoverContext } from "@/game/cinematic-cover";
import { applyCoachDecision, coachDecision } from "@/game/coach-decisions";
import { CLUBS } from "@/game/data/leagues";
import {
  acceptOffer as acceptContract,
  advanceWeek,
  buildMoments,
  createAthlete,
  negotiateOffer,
  retire,
} from "@/game/player-career/engine";
import type { PlayerCareerState } from "@/game/player-career/types";
import { buildTeamSetup } from "@/game/quickMatch";
import { sellToClub, signRealPlayer } from "@/game/realMarket";
import { MatchSim } from "@/game/sim";
import { DRILLS, playFriendly, runDrill } from "@/game/training-drills";
import { generateMarket, releasePlayer, signPlayer } from "@/game/transfers";
import type { CareerState } from "@/game/types";
import { applyTalk, detectUnhappy, type TalkAction, talkTo } from "@/game/unhappy";
import en from "./saved/en";
import es from "./saved/es";
import { commaMoney, portugueseCommentary, savedTextReader } from "./saved-text";

const readers = { en: savedTextReader(en, true), es: savedTextReader(es) };
const AT = Date.UTC(2026, 0, 1);

/** Sentences without a translation, with the numbers and names they came with. */
const missing = (sentences: Iterable<string>) =>
  [...new Set(sentences)].filter(
    (text) => text && (readers.en(text) === null || readers.es(text) === null),
  );

class Written extends Set<string> {
  career(state: CareerState) {
    const world = worldFor(state);
    for (const { title, body } of state.news) this.add(title).add(body);
    for (const { title, detail } of world.memories) this.add(title).add(detail);
    this.add(world.fans.lastReaction);
    return state;
  }
  player(state: PlayerCareerState) {
    for (const { title } of state.news) this.add(title);
    for (const award of state.awards) this.add(award);
    for (const { reasons } of state.lastMatch ? [state.lastMatch] : [])
      for (const reason of reasons) this.add(reason);
    if (state.injury) this.add(state.injury.label);
    return state;
  }
}

describe("the words", () => {
  const rows = (pack: string) => pack.split("\n").map((line) => line.split("|"));
  const slots = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(([slot]) => slot).sort();

  it.each([
    ["en", en],
    ["es", es],
  ])("keep every part of the sentence in %s", (_, pack) => {
    const seen = new Set<string>();
    for (const [from = "", to = "", ...rest] of rows(pack)) {
      expect(rest, from).toEqual([]);
      // {obs} is free text in Portuguese, so a translation leaves it out.
      expect(slots(to), from).toEqual(slots(from).filter((slot) => slot !== "{obs}"));
      expect(seen.has(from), from).toBe(false);
      seen.add(from);
    }
  });

  it("cover the same sentences in both languages", () => {
    expect(rows(es).map(([from]) => from)).toEqual(rows(en).map(([from]) => from));
  });

  it("translate a sentence with its parts", () => {
    expect(readers.en("Copa do Brasil: classificado! (2x1 contra Santos)")).toBe(
      "Copa do Brasil: through! (2x1 against Santos)",
    );
    expect(readers.en("Quartas de final pela frente.")).toBe("Next: Quarter-finals.");
    expect(readers.en("Fim do empréstimo: Teste volta ao Flamengo.")).toBe(
      "End of the loan: Teste returns to Flamengo.",
    );
    expect(readers.es("Fim do empréstimo: Teste volta ao Flamengo.")).toBe(
      "Fin de la cesión: Teste vuelve a Flamengo.",
    );
    expect(readers.es("12': gol (girar e finalizar)")).toBe("12': gol (girar y rematar)");
    expect(readers.en("Flamengo agora comporta 45.000 torcedores.")).toBe(
      "Flamengo now have room for 45,000 fans.",
    );
    expect(
      readers.en(
        "Liga · Em casa. A torcida reconhece a resposta do grupo. 2 jovens ganharam espaço na equipe.",
      ),
    ).toBe(
      "League · At home. The fans recognise the group's answer. 2 young players earned a place in the team.",
    );
    expect(readers.en("Fim de jogo: FLA 1 x 1 PAL. Nos pênaltis, FLA leva a vaga.")).toBe(
      "Full time: FLA 1 x 1 PAL. FLA go through on penalties.",
    );
  });

  it("write money with the comma of the language", () => {
    const offer = "Proposta de €29.8M por Rossi. Decida no Mercado.";
    expect(commaMoney(offer)).toContain("€29,8M");
    const season =
      "Fim da temporada 1: 12 jogos, 21 gols, 1 assistências, nota média 5.29. Rafa é eleito o melhor em campo (nota 8.2).";
    expect(commaMoney(season)).toBe(
      "Fim da temporada 1: 12 jogos, 21 gols, 1 assistência, nota média 5,29. Rafa é eleito o melhor em campo (nota 8,2).",
    );
    expect(readers.en(season)).toContain("21 goals, 1 assist, average rating 5.29");
    expect(readers.es(season)).toContain("21 goles, 1 asistencia, nota media 5,29");
    expect(readers.es(offer)).toContain("€29,8M");
    expect(readers.en(offer)).toContain("€29.8M");
  });

  it("leave no reason for a place in Portuguese", () => {
    const reasons = [
      "Campeão da Copa do Brasil",
      "Vice da Copa do Brasil",
      "2º na Brasileirão Série A",
      "Campeão continental da temporada anterior",
      "Participante da primeira divisão nacional",
      "Classificação nacional para torneio regional",
      "Classificado no torneio regional CONCACAF",
      "Classificação no Campeonato Baiano",
      "Finalista do Campeonato Baiano",
      "Próximo colocado elegível na liga",
    ];
    for (const reason of reasons)
      for (const read of [readers.en, readers.es]) {
        const said = read(`${reason}. Inscrição na próxima temporada (fase principal).`)!;
        expect(said, reason).not.toContain(reason);
      }
  });

  it("fix the contraction the older rules miss", () => {
    expect(portugueseCommentary("NA TRAVE! Pedro explode em a trave!")).toBe(
      "NA TRAVE! Pedro explode na trave!",
    );
    expect(portugueseCommentary("NA TRAVE! Pedro explode em o travessão!")).toBe(
      "NA TRAVE! Pedro explode no travessão!",
    );
    expect(portugueseCommentary("Intervalo.")).toBe("Intervalo.");
  });

  it("never send a side back and forward at once", () => {
    const tactics = { formation: "4-3-3", mentality: 2, pressing: 1, width: 1, tempo: 1 } as const;
    const { notes } = halfTimePlan(
      { goals: 0, shots: 3, possession: 50 },
      { goals: 1, shots: 8, possession: 50 },
      tactics,
      tactics,
    );
    // What a match writes is part of its replay, so only the reading changes.
    const talk = `No intervalo, Flamengo ${notes.join(" e ")}.`;
    expect(talk).toBe("No intervalo, Flamengo recua e fecha o meio e se lança ao ataque.");
    expect(portugueseCommentary(talk)).toBe(
      "No intervalo, Flamengo fecha o meio e se lança ao ataque.",
    );
    expect(readers.en(talk)).toBe(
      "At half-time, Flamengo close the middle and throw themselves forward.",
    );
    expect(readers.es(talk)).toBe("En el descanso, Flamengo cierra el medio y se lanza al ataque.");
    const back = "No intervalo, Flamengo recua e fecha o meio.";
    expect(portugueseCommentary(back)).toBe(back);
  });

  it("never show half a translation", () => {
    expect(readers.en("Intervalo. Uma frase que o jogo não escreve.")).toBeNull();
    expect(readers.en("Uma frase que o jogo não escreve.")).toBeNull();
  });
});

describe("what the game writes", () => {
  it("is translated in whole matches, up to the penalties", () => {
    const written = new Written();
    for (const knockout of [false, true])
      for (let match = 0; match < 6; match++) {
        const sim = new MatchSim(
          buildTeamSetup("fla"),
          buildTeamSetup("pal"),
          `words-${knockout}-${match}`,
          { knockout },
        );
        for (let step = 0; !sim.finished && step < 30_000; step++) {
          if (sim.phase === "half")
            sim.applyTeamTalk("home", (["motivar", "cobrar", "poupar"] as const)[match % 3]!);
          sim.step(0.5);
        }
        for (const event of sim.events) written.add(event.text);
      }
    expect(written.size).toBeGreaterThan(200);
    expect(missing(written)).toEqual([]);
  }, 120_000);

  it("is translated along three seasons of a career", () => {
    const written = new Written();
    let state = written.career(initCareer("bra", "fla", "Davi"));
    // The last round closes the season by itself and opens the next one.
    for (let week = 0; week < 200 && state.season < 4; week++) {
      const { round } = state;
      const [starter, other, third] = state.lineup;
      const fixture = state.fixtures.find(
        (game) => game.round === round && [game.home, game.away].includes(state.clubId),
      );
      const before = state;
      const decision = coachDecision(state);
      if (decision) state = applyCoachDecision(state, decision.id, decision.options[round % 3]!.id);
      written.career(state);
      state = written.career(runDrill(state, DRILLS[round % DRILLS.length]!.id));
      const friendly = playFriendly(state, round % 2 ? "flu" : "pal");
      if (friendly) state = written.career(friendly.state);
      const result = fixture ? { hg: round % 4, ag: (round * 3) % 4 } : null;
      state = advanceRound(
        state,
        result,
        result
          ? [
              {
                pid: starter!,
                played: true,
                minutes: 90,
                goals: 1,
                assists: 0,
                red: round % 9 === 0,
              },
              { pid: other!, played: true, minutes: 90, goals: 0, assists: 1, yellow: 1 },
              {
                pid: third!,
                played: true,
                minutes: 60,
                goals: 0,
                assists: 0,
                injuryWeeks: round % 11 === 0 ? 2 : 0,
              },
            ]
          : [],
        "Liga",
        AT,
      );
      state = { ...recordWorldTransition(before, state), sacked: false, pressure: 40 };
      written.career(state);
    }
    expect(state.season).toBe(4);
    expect(written.size).toBeGreaterThan(200);
    expect(missing(written)).toEqual([]);
  }, 120_000);

  it("is translated in the market, the dressing room and the interviews", () => {
    const written = new Written();
    const base = initCareer("bra", "fla", "Davi");
    const rich = { ...base, finances: { ...base.finances, budget: 900 } };
    const mine = Object.values(rich.players).filter((player) => player.clubId === rich.clubId);
    const target = {
      id: "real-1",
      name: "Nome de Teste",
      pos: "FW" as const,
      age: 24,
      ovr: 74,
      number: 9,
      nationality: null,
      photo: null,
      clubId: "pal",
    };
    const steps: [string, CareerState][] = [
      ["contratação", signPlayer(rich, generateMarket("words", 12)[0]!)],
      ["rescisão", releasePlayer(rich, mine.at(-1)!.id)],
      ["reforço", signRealPlayer(rich, target, { fee: 5, wage: 40 })],
      ["empréstimo", signRealPlayer(rich, target, { fee: 1, wage: 40, loan: true })],
      ["venda", sellToClub(rich, mine.at(-1)!.id, "pal", 5)],
      ["demissão", resign(rich)],
    ];
    for (const [name, after] of steps) {
      expect(after, name).not.toBe(rich);
      written.career(recordWorldTransition(rich, after));
    }

    const [upset] = mine;
    const unhappy: CareerState = {
      ...rich,
      players: { ...rich.players, [upset!.id]: { ...upset!, morale: 20, unhappy: true } },
    };
    const grievance = detectUnhappy(unhappy).find(({ pid }) => pid === upset!.id)!;
    for (const action of ["elogiar", "prometer", "multar", "liberar"] satisfies TalkAction[]) {
      const player = unhappy.players[upset!.id]!;
      const answer = talkTo(unhappy, player, grievance, action);
      for (const ok of [true, false])
        written.career(applyTalk(unhappy, player.id, action, { ...answer, ok }));
    }

    const eventKey = `interview:${rich.clubId}:${rich.season}:${rich.round}`;
    for (const type of ["routine", "defeat"] as const)
      for (const response of [
        "provoke",
        "protect",
        "discipline",
        "tactical",
        "youth",
        "diplomatic",
      ] as const)
        written.career(applyInterviewDecision(rich, { eventKey, type, response } as never));
    for (const [stance, headline] of [
      ["protect", "Treinador banca o time antes do jogo"],
      ["diplomatic", "Treinador prega cautela antes do jogo"],
      ["provoke", "Treinador provoca e incendeia a véspera"],
    ] as const)
      written.career(recordLegacyInterview(rich, stance, headline));

    for (const pressure of [80, 30])
      for (const [condition, morale] of [
        [60, 70],
        [90, 40],
        [90, 80],
      ] as const) {
        const players = Object.fromEntries(
          Object.entries(rich.players).map(([id, p]) => [id, { ...p, condition, morale }]),
        );
        const desk = { ...rich, round: 5, pressure, players };
        const decision = coachDecision(desk)!;
        written.add(decision.category).add(decision.title).add(decision.context);
        for (const { id, title, tradeoff, outcome } of decision.options) {
          written.add(title).add(tradeoff).add(outcome);
          written.career(applyCoachDecision(desk, decision.id, id));
        }
      }
    expect(missing(written)).toEqual([]);
  });

  it("is translated on the cover of the club", () => {
    const calm = {
      titleConfirmed: false,
      injuredCount: 0,
      boardApproval: 80,
      drillDone: true,
      hasNextFixture: false,
      recentResultsCount: 3,
    };
    const covers = [
      calm,
      { ...calm, titleConfirmed: true },
      { ...calm, boardApproval: 20 },
      { ...calm, injuredCount: 4 },
    ].map(selectCareerCoverContext);
    const shown = covers.flatMap(({ kind, headline, ctaLabel }) =>
      kind === "trophy" ? [headline] : [headline, ctaLabel],
    );
    expect(missing(shown)).toEqual([]);
  });

  it("is translated for every choice of the scenes", () => {
    const written = new Written();
    const base = initCareer("bra", "fla", "Davi");
    const pid = base.lineup[0]!;
    for (const scene of Object.values(CUTSCENES))
      for (const line of scene.lines)
        for (const { effect } of line.choices ?? []) {
          if (!effect) continue;
          for (const support of [80, 10])
            written.career(
              applyChoiceEffect(base, effect, {
                playerId: pid,
                moraleDelta: 2,
                trustDelta: 2,
                respectDelta: 1,
                support,
                resistance: 40,
              } as never),
            );
        }
    expect(missing(written)).toEqual([]);
  });

  it("is translated when jobs and offers come", () => {
    const written = new Written();
    let state = initCareer("bra", "fla", "Davi");
    for (let round = 0; round < 38 && !(state.offers?.length && state.jobOffers?.length); round++) {
      const fixture = state.fixtures.find(
        (game) => game.round === state.round && [game.home, game.away].includes(state.clubId),
      );
      const home = fixture?.home === state.clubId;
      state = advanceRound(
        state,
        fixture ? { hg: home ? 3 : 0, ag: home ? 0 : 3 } : null,
        [],
        "Liga",
        AT,
      );
      written.career(state);
    }
    const [offer] = state.offers ?? [];
    if (offer) written.career(recordWorldTransition(state, acceptOffer(state, offer.id)));
    const [job] = state.jobOffers ?? [];
    if (job) written.career(takeJob(state, job.id));
    expect(missing(written)).toEqual([]);
  }, 60_000);

  it("is translated along the career of a player", () => {
    const written = new Written();
    for (const position of ["ATA", "MEI", "ZAG", "GOL"] as const) {
      let state = createAthlete(
        {
          slot: 1,
          name: "Teste da Silva",
          nickname: "Teste",
          nation: "Brasil",
          hometown: "Rio",
          position,
          foot: "direito",
          heightCm: 182,
          build: "atletico",
          personality: "ambicioso",
          origin: "base",
          clubId: Object.keys(CLUBS)[0]!,
          appearance: { skin: 2, hair: 1, hairColor: 0, beard: 0, boots: 0 },
          shirtNumber: 9,
        },
        AT,
      );
      for (let week = 0; week < 220 && !state.retired; week++) {
        const moments = buildMoments(state);
        for (const { prompt, options } of moments) {
          written.add(prompt);
          for (const { label } of options) written.add(label);
        }
        const choices = Object.fromEntries(
          moments.map(({ id, options }) => [id, options[week % options.length]!.id]),
        );
        state = written.player(
          advanceWeek(state, { focus: ["tecnico", "fisico"], intensity: "pesado", choices }, AT),
        );
        const [offer] = state.offers;
        if (offer && week % 3 === 0) state = written.player(acceptContract(state, offer.id, AT));
        else if (offer) state = written.player(negotiateOffer(state, offer.id, AT).state);
      }
      written.player(retire(state, AT));
    }
    expect(written.size).toBeGreaterThan(150);
    expect(missing(written)).toEqual([]);
  }, 60_000);
});

it("agrees with the name of the competition in Portuguese", () => {
  const said: [string, string][] = [
    ["Fim de caminhada na Oitavas de final.", "Fim de caminhada nas Oitavas de final."],
    ["Fim de caminhada na Semifinal.", "Fim de caminhada na Semifinal."],
    ["🏆 Campeão da Mundial de Clubes!", "🏆 Campeão do Mundial de Clubes!"],
    ["🏆 Campeão da Copa Libertadores!", "🏆 Campeão da Copa Libertadores!"],
    ["Flamengo conquistou a Brasileirão Série A.", "Flamengo conquistou o Brasileirão Série A."],
    [
      "Com o 2º lugar, o clube sobe para a Brasileirão Série A na próxima temporada.",
      "Com o 2º lugar, o clube sobe para o Brasileirão Série A na próxima temporada.",
    ],
  ];
  for (const [saved, shown] of said) expect(commaMoney(saved)).toBe(shown);
});
