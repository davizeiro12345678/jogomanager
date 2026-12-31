import { describe, expect, it } from "vitest";
import { CLUBS, getLeague } from "@/game/data/leagues";
import type { PlayerCareerState } from "./types";
import { MAX_FOLLOWERS } from "./followers";
import {
  opponentFor,
  declineOffer,
  acceptOffer,
  advanceWeek,
  buildMoments,
  careerTotals,
  createAthlete,
  negotiateOffer,
  overall,
  prepareMoments,
  seasonLength,
  trainingOutlook,
} from "./engine";

const clubId = Object.keys(CLUBS)[0]!;
const PLAN = { focus: ["tecnico", "fisico"], intensity: "normal" } as const;
const week = (state: PlayerCareerState) =>
  advanceWeek(state, { ...PLAN, focus: [...PLAN.focus] }, state.updatedAt + 1);
/** Plays until a new season opens, turning every offer down. */
function finishSeason(state: PlayerCareerState) {
  let next = { ...state, offers: [] as PlayerCareerState["offers"] };
  while (next.season === state.season) next = { ...week(next), offers: [] };
  return next;
}
const make = () =>
  createAthlete(
    {
      slot: 1,
      name: "Teste da Silva",
      nickname: "Teste",
      nation: "Brasil",
      hometown: "Rio",
      position: "ATA",
      foot: "direito",
      heightCm: 182,
      build: "atletico",
      personality: "profissional",
      origin: "base",
      clubId,
      appearance: { skin: 2, hair: 1, hairColor: 0, beard: 0, boots: 0 },
      shirtNumber: 9,
    },
    1000,
  );

describe("carreira de jogador", () => {
  it("é determinística", () => {
    const a = advanceWeek(make(), { focus: ["tecnico", "fisico"], intensity: "normal" }, 1);
    const b = advanceWeek(make(), { focus: ["tecnico", "fisico"], intensity: "normal" }, 1);
    expect(a).toEqual(b);
  });

  it("limita a negociação de contrato a uma contraproposta sem perder o determinismo", () => {
    const original = make();
    const newClubId = Object.keys(CLUBS).find((id) => id !== original.clubId)!;
    original.offers = [
      { id: "test-offer", clubId: newClubId, salary: 2000, years: 3, loan: false },
    ];
    const a = negotiateOffer(original, "test-offer", 2000);
    const b = negotiateOffer(original, "test-offer", 2000);
    expect(a).toEqual(b);
    // O save original não muda enquanto uma negociação está sendo calculada.
    expect(original.offers[0]?.negotiationRounds).toBeUndefined();
    if (a.accepted) {
      expect(a.state.offers[0]?.salary).toBe(2300);
      expect(a.state.offers[0]?.negotiationRounds).toBe(1);
      expect(a.state.updatedAt).toBe(2000);
      const again = negotiateOffer(a.state, "test-offer", 3000);
      expect(again.accepted).toBe(false);
      expect(again.state).toEqual(a.state);
    } else {
      expect(a.state.offers).toHaveLength(0);
    }
  });

  it("oferece lances variados por posição sem exigir carrinho do goleiro", () => {
    const goalkeeper = { ...make(), position: "GOL" as const, week: 8 };
    const chances = buildMoments(goalkeeper);
    expect(buildMoments(goalkeeper)).toEqual(chances);
    expect(chances.length).toBeGreaterThanOrEqual(3);
    expect(chances.length).toBeLessThanOrEqual(4);
    expect(
      chances.every((moment) => moment.options.every((choice) => choice.attr !== "carrinho")),
    ).toBe(true);
    expect(
      chances.every((moment) =>
        moment.options.some(
          (choice) =>
            choice.reward === "save" || choice.reward === "keep" || choice.reward === "assist",
        ),
      ),
    ).toBe(true);
  });

  it("projeta energia e risco do mesmo modo que a simulação", () => {
    const tired = { ...make(), energy: 15 };
    expect(trainingOutlook(tired, "pesado")).toMatchObject({
      energyAfter: 10,
      injuryRisk: 0.07,
    });
    expect(trainingOutlook(tired, "leve").energyAfter).toBe(27);
    expect(
      trainingOutlook({ ...tired, injury: { label: "Lesão", weeksLeft: 2 } }, "pesado").injuryRisk,
    ).toBe(0);
  });

  it("impede evolução de atributos enquanto o atleta recupera uma lesão", () => {
    const player = make();
    player.energy = 30;
    player.injury = { label: "Estiramento", weeksLeft: 3 };
    const previousAttrs = structuredClone(player.attrs);
    expect(trainingOutlook(player, "pesado")).toMatchObject({
      energyAfter: 48,
      injuryRisk: 0,
    });
    const next = advanceWeek(player, { focus: ["tecnico"], intensity: "pesado" }, 10);
    expect(next.attrs).toEqual(previousAttrs);
    expect(next.injury?.weeksLeft).toBe(2);
    expect(next.energy).toBeGreaterThan(player.energy);
  });

  it("evolui ao longo de temporadas e envelhece", () => {
    let s = make();
    const start = overall(s);
    const weeks = seasonLength(s) * 3;
    for (let i = 0; i < weeks && !s.retired; i++)
      s = advanceWeek(s, { focus: ["tecnico", "mental"], intensity: "normal" }, i);
    expect(s.age).toBeGreaterThanOrEqual(19);
    expect(overall(s)).toBeGreaterThan(start);
    expect(careerTotals(s).apps).toBeGreaterThanOrEqual(0);
  });
});

describe("transferências e empréstimos", () => {
  const [, otherId, thirdId] = Object.keys(CLUBS);
  const offer = (id: string, club: string, loan: boolean) => ({
    id,
    clubId: club,
    salary: 9000,
    years: loan ? 1 : 3,
    loan,
  });
  const loaned = () => {
    const state = make();
    state.contract.untilSeason = 5;
    state.offers = [offer("loan", otherId!, true)];
    return { state, next: acceptOffer(state, "loan", 2000) };
  };

  it("devolve clube, liga, contrato e salário quando o empréstimo termina", () => {
    const { state, next } = loaned();
    expect(next).toMatchObject({ clubId: otherId, contract: { salary: 9000, untilSeason: 2 } });
    const still = finishSeason(next);
    expect(still.clubId).toBe(otherId);
    const back = finishSeason(still);
    expect(back.clubId).toBe(state.clubId);
    expect(back.leagueId).toBe(state.leagueId);
    expect(back.contract).toEqual(state.contract);
    expect(back.current).toMatchObject({ season: 3, clubId: state.clubId, apps: 0 });
    expect(back.loanFrom).toBeUndefined();
    expect(back.news.map((n) => n.title)).toContain(
      `Fim do empréstimo: Teste volta ao ${CLUBS[state.clubId]!.name}.`,
    );
    const paid = week(back);
    expect(paid.money - back.money).toBe(
      state.contract.salary + paid.lastMatch!.goals * state.contract.goalBonus,
    );
  });

  it("lembra do clube dono em um segundo empréstimo e o esquece em uma venda", () => {
    const { state, next } = loaned();
    next.offers = [offer("again", thirdId!, true), offer("sale", thirdId!, false)];
    expect(acceptOffer(next, "again", 3000).loanFrom).toMatchObject({
      clubId: state.clubId,
      contract: state.contract,
    });
    const sold = acceptOffer(next, "sale", 3000);
    expect(sold.loanFrom).toBeUndefined();
    expect(finishSeason(finishSeason(sold)).clubId).toBe(thirdId);
  });

  it("conta a temporada inteira nos prêmios e nas metas de quem muda de clube no meio", () => {
    const state = make();
    state.week = 20;
    state.current = {
      ...state.current,
      apps: 18,
      starts: 18,
      goals: 12,
      assists: 8,
      ratingSum: 18 * 7.6,
    };
    state.offers = [offer("sale", otherId!, false)];
    const moved = acceptOffer(state, "sale", 2000);
    moved.week = seasonLength(moved);
    moved.injury = null;
    moved.current = { ...moved.current, apps: 2, starts: 2, goals: 6, ratingSum: 2 * 7.6 };
    const ended = week(moved);
    expect(ended.awards).toContain("Artilheiro da temporada 1");
    expect(ended.traits).toEqual(expect.arrayContaining(["finalizador", "construtor"]));
    expect(ended.news.some((n) => /^Metas da temporada 1: 3\/3/.test(n.title))).toBe(true);
    // Each club keeps its own line, and no goal counts twice.
    expect(ended.history.filter((line) => line.season === 1)).toHaveLength(2);
    expect(careerTotals(ended).goals).toBe(18 + (ended.lastMatch?.goals ?? 0));
  });
});

describe("números que o jogador lê", () => {
  it("dá um apelido a quem começa o nome com um espaço", () => {
    const { nickname } = createAthlete(
      { ...make(), clubId, name: "  Rafa Lima", nickname: "" },
      1000,
    );
    expect(nickname).toBe("Rafa");
  });

  it("não passa de um público possível, por melhor que seja a carreira", () => {
    const state = make();
    const start = state.followers;
    let star = state;
    for (const key of Object.keys(star.attrs)) star.attrs[key] = 97;
    star.potential = 97;
    let early = 0;
    while (!star.retired) {
      star = { ...week(star), offers: [], energy: 95, trust: 95, injury: null };
      if (star.season === 3 && !early) early = star.followers;
    }
    expect(early).toBeGreaterThan(start * 2);
    expect(star.followers).toBeGreaterThan(early);
    expect(star.followers).toBeLessThanOrEqual(MAX_FOLLOWERS);
  });

  it("só tem lances enquanto o atleta está em campo", () => {
    let state = make();
    const seen = { titular: 0, reserva: 0 };
    for (let i = 0; i < 260 && !state.retired; i++) {
      state = { ...week(state), offers: [], injury: null, trust: i % 2 ? 90 : 45, energy: 90 };
      const { role, minutes, reasons } = state.lastMatch!;
      if (role === "fora") continue;
      const [from, to] = role === "titular" ? [0, minutes] : [90 - minutes, 90];
      for (const reason of reasons) {
        const at = Number(/^(\d+)'/.exec(reason)?.[1] ?? Number.NaN);
        if (Number.isNaN(at)) continue;
        seen[role]++;
        expect(at, `${role} ${minutes} min: ${reason}`).toBeGreaterThanOrEqual(from!);
        expect(at, `${role} ${minutes} min: ${reason}`).toBeLessThanOrEqual(to!);
      }
    }
    expect(Math.min(seen.titular, seen.reserva)).toBeGreaterThan(10);
  });
});

describe("defeitos de regra", () => {
  const inLeague = (leagueId: string) => {
    const state = make();
    state.leagueId = leagueId;
    state.clubId = getLeague(leagueId).clubs[0]!.id;
    return state;
  };
  const fixtures = (leagueId: string) => {
    const state = inLeague(leagueId);
    const rivals = getLeague(leagueId).clubs.length - 1;
    return Array.from({ length: rivals * 2 }, (_, i) => {
      state.week = i + 1;
      const { club, home } = opponentFor(state);
      return `${club.id}:${home}`;
    });
  };

  it("enfrenta cada rival uma vez em casa e uma fora, com liga par ou ímpar", () => {
    for (const id of ["ind", "bra"]) expect(new Set(fixtures(id)).size).toBe(fixtures(id).length);
    // Even divisions keep the venue they always had: home on the odd weeks.
    fixtures("bra").forEach((match, i) => expect(match.endsWith(":true")).toBe(i % 2 === 0));
  });

  it("não convoca quem está lesionado", () => {
    let state = make();
    for (let i = 0; i < 120; i++) {
      // The draw is seeded by season and week, so each pass needs its own.
      state.season = 1 + Math.floor(i / 30);
      state.week = 1 + (i % 30);
      state.reputation = 90;
      state.form = 95;
      state.injury = { label: "Coxa", weeksLeft: 5 };
      state = week(state);
    }
    expect(state.nationalCaps).toBe(0);
  });

  it("não repete o id de uma notícia com a lista cheia", () => {
    const state = make();
    state.news = Array.from({ length: 40 }, (_, i) => ({ ...state.news[0]!, id: `old-${i}` }));
    state.offers = [{ id: "r", clubId: state.clubId, salary: 9000, years: 2, loan: false }];
    const once = acceptOffer(state, "r", 2000);
    once.offers = state.offers;
    const ids = acceptOffer(once, "r", 3000).news.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("marca a data ao recusar e ignora uma oferta que não existe", () => {
    const state = make();
    state.offers = [{ id: "x", clubId: state.clubId, salary: 1, years: 1, loan: false }];
    expect(declineOffer(state, "x", 5000).updatedAt).toBe(5000);
    expect(declineOffer(state, "nada", 5000)).toBe(state);
  });

  it("renova com o próprio clube sem perder confiança, entrosamento ou a temporada", () => {
    const state = make();
    state.trust = 80;
    state.chemistry = 70;
    state.current = { ...state.current, apps: 10, goals: 4 };
    state.offers = [{ id: "r", clubId: state.clubId, salary: 9000, years: 2, loan: false }];
    const next = acceptOffer(state, "r", 2000);
    expect(next).toMatchObject({ trust: 80, chemistry: 70, current: state.current });
    expect(next.history).toEqual(state.history);
    expect(next.contract).toMatchObject({ salary: 9000, untilSeason: state.season + 2 });
    expect(next.news[0]!.title).toBe("Teste renova o vínculo");
  });
});

it("leaves an undecided moment to the safest option, as the screen promises", () => {
  let state = make();
  let decided = 0;
  for (let i = 0; i < 30; i++) {
    const ready = prepareMoments(state);
    const moments = ready.pendingMoment?.moments ?? [];
    const choices = Object.fromEntries(
      moments.map((m) => [m.id, [...m.options].sort((a, b) => a.risk - b.risk)[0]!.id]),
    );
    decided += moments.filter((m) => choices[m.id] !== m.options.at(-1)!.id).length;
    const plan = { focus: [...PLAN.focus], intensity: PLAN.intensity };
    const left = advanceWeek(ready, plan, 1);
    expect(left.lastMatch).toEqual(advanceWeek(ready, { ...plan, choices }, 1).lastMatch);
    state = { ...left, offers: [], injury: null };
  }
  expect(decided).toBeGreaterThan(0);
});
