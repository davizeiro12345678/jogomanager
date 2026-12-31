import type { PlayerCareerState, PlayerPosition, SeasonLine } from "./types";

/** Metas sazonais são derivadas do save: não dependem do relógio ou de dados remotos. */
export interface SeasonObjective {
  id: "minutos" | "impacto" | "regularidade";
  title: string;
  detail: string;
  current: number;
  target: number;
  display: string;
  complete: boolean;
  /** Consequências são consolidadas uma única vez ao encerrar a temporada. */
  consequence: string;
}

/** The whole season: a transfer in the middle of it closes one club's line and opens another. */
export function seasonTotals(state: PlayerCareerState): SeasonLine {
  const lines = state.history.filter((line) => line.season === state.season);
  // Retiring already moved the open line to the history.
  if (!state.retired) lines.push(state.current);
  const sum = (key: "apps" | "starts" | "goals" | "assists" | "ratingSum" | "motm") =>
    lines.reduce((total, line) => total + line[key], 0);
  return {
    ...state.current,
    apps: sum("apps"),
    starts: sum("starts"),
    goals: sum("goals"),
    assists: sum("assists"),
    ratingSum: sum("ratingSum"),
    motm: sum("motm"),
  };
}

function isDefensive(position: PlayerPosition): boolean {
  return position === "GOL" || position === "ZAG" || position === "LAT" || position === "VOL";
}

/** Nunca toma decisões por timestamp: salva e verifica apenas estatísticas do ano atual. */
export function seasonObjectives(state: PlayerCareerState, seasonWeeks: number): SeasonObjective[] {
  const weeks = Math.max(10, Math.floor(seasonWeeks));
  const appsTarget = Math.min(12, Math.max(4, Math.round(weeks * 0.36)));
  const defensive = isDefensive(state.position);
  const season = seasonTotals(state);
  const impactTarget = defensive
    ? Math.min(8, Math.max(3, Math.round(weeks * 0.23)))
    : Math.min(7, Math.max(2, Math.round(weeks * 0.18)));
  const impact = defensive ? season.starts : season.goals + season.assists;
  const average = season.apps > 0 ? season.ratingSum / season.apps : 0;
  const ratingTarget = state.position === "GOL" ? 6.7 : defensive ? 6.75 : 6.9;
  const sampleReady = season.apps >= 4;

  return [
    {
      id: "minutos",
      title: "Ganhar espaço no elenco",
      detail: "Participe de partidas para conquistar a confiança do treinador.",
      current: season.apps,
      target: appsTarget,
      display: `${season.apps}/${appsTarget} jogos`,
      complete: season.apps >= appsTarget,
      consequence: "Mais confiança e moral se alcançar a meta; cobranças se ficar abaixo.",
    },
    {
      id: "impacto",
      title: defensive ? "Consolidar a titularidade" : "Participar dos gols",
      detail: defensive
        ? "A consistência como titular pesa mais para goleiros, zagueiros e volantes."
        : "Gols e assistências contam igualmente; o alvo não depende de sorte em convocações.",
      current: impact,
      target: impactTarget,
      display: defensive
        ? `${impact}/${impactTarget} titularidades`
        : `${impact}/${impactTarget} participações em gols`,
      complete: impact >= impactTarget,
      consequence: "Uma boa temporada eleva a confiança; desempenho insuficiente reduz moral.",
    },
    {
      id: "regularidade",
      title: "Manter atuações consistentes",
      detail: "A nota média só conta depois de pelo menos quatro aparições.",
      current: sampleReady ? Number(average.toFixed(2)) : 0,
      target: ratingTarget,
      display: sampleReady
        ? `Nota ${average.toFixed(2)} / alvo ${ratingTarget.toFixed(2)}`
        : `Jogue ${Math.max(0, 4 - season.apps)} partida(s) para avaliar a média`,
      complete: sampleReady && average >= ratingTarget,
      consequence: "A regularidade melhora sua reputação e gera interesse de clubes.",
    },
  ];
}

export function seasonObjectiveSummary(state: PlayerCareerState, seasonWeeks: number) {
  const objectives = seasonObjectives(state, seasonWeeks);
  const completed = objectives.filter((objective) => objective.complete).length;
  return { objectives, completed, total: objectives.length };
}
