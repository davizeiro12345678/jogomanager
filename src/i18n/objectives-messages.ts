import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  title: "Próximos objetivos",
  progress: "Progresso: {goal}",
  away: "Bem-vindo de volta. Seu clube parou na rodada {round} da temporada {season}. Agora: {goal}.",

  pressure: "Aliviar a pressão da diretoria",
  pressureHint: "A pressão está em {n} de 100. Vitórias nas próximas rodadas evitam a demissão.",
  pressureGo: "Ver diretoria",
  keep: "Manter o time entre os {target} primeiros",
  keepFirst: "Manter o time em 1º lugar",
  keepHint: "Você está em {pos}º, dentro da meta da diretoria. Rodadas restantes: {left}.",
  reach: "Chegar entre os {target} primeiros",
  reachFirst: "Chegar ao 1º lugar",
  reachHint:
    "Você está em {pos}º. Pontos para passar o {target}º: {gap}. Rodadas restantes: {left}.",
  finish: "Terminar entre os {target} primeiros",
  finishFirst: "Terminar em 1º lugar",
  finishHint: "É a meta da diretoria. Rodadas da temporada: {left}.",
  tableGo: "Ver tabela",
  match: "Vencer {club}",
  matchHint: "Rodada {n}. Três pontos aproximam você da meta.",
  matchGo: "Preparar jogo",
  rest: "Folga na rodada {n}",
  restHint: "Seu clube não joga agora. Avance a rodada para seguir a temporada.",
  restGo: "Avançar a rodada",
  season: "Encerrar a temporada",
  seasonHint: "Todos os jogos foram disputados. Veja o balanço e comece a próxima temporada.",
  seasonGo: "Ver balanço",
  milestoneHint: "Faltam {left} para o próximo marco da carreira.",
  milestoneGo: "Ver conquistas",
  milestones:
    "Partidas comandadas: {n}|Vitórias: {n}|Gols marcados: {n}|Troféus: {n}|Temporadas completas: {n}|Acessos conquistados: {n}|Caixa do clube: €{n}M|Maior contratação: €{n}M",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "Next goals",
    progress: "Progress: {goal}",
    away: "Welcome back. Your club stopped in round {round} of season {season}. Now: {goal}.",

    pressure: "Ease the board's pressure",
    pressureHint: "Pressure is at {n} of 100. Wins in the next rounds keep you in the job.",
    pressureGo: "See the board",
    keep: "Keep the team in the top {target}",
    keepFirst: "Keep the team in first place",
    keepHint: "You are #{pos}, within the board's target. Rounds left: {left}.",
    reach: "Get into the top {target}",
    reachFirst: "Get to first place",
    reachHint: "You are #{pos}. Points to pass #{target}: {gap}. Rounds left: {left}.",
    finish: "Finish in the top {target}",
    finishFirst: "Finish in first place",
    finishHint: "This is the board's target. Rounds in the season: {left}.",
    tableGo: "See the table",
    match: "Beat {club}",
    matchHint: "Round {n}. Three points bring you closer to the target.",
    matchGo: "Prepare the match",
    rest: "No match in round {n}",
    restHint: "Your club rests now. Move the round on to continue the season.",
    restGo: "Move the round on",
    season: "Finish the season",
    seasonHint: "Every match has been played. See the review and start the next season.",
    seasonGo: "See the review",
    milestoneHint: "{left} to go until the next career landmark.",
    milestoneGo: "See achievements",
    milestones:
      "Matches managed: {n}|Wins: {n}|Goals scored: {n}|Trophies: {n}|Full seasons: {n}|Promotions: {n}|Club cash: €{n}M|Biggest signing: €{n}M",
  },
  es: {
    title: "Próximos objetivos",
    progress: "Progreso: {goal}",
    away: "Bienvenido de nuevo. Tu club se quedó en la jornada {round} de la temporada {season}. Ahora: {goal}.",

    pressure: "Aliviar la presión de la directiva",
    pressureHint: "La presión está en {n} de 100. Ganar en las próximas jornadas evita el despido.",
    pressureGo: "Ver directiva",
    keep: "Mantener al equipo entre los {target} primeros",
    keepFirst: "Mantener al equipo en el 1.º puesto",
    keepHint: "Estás {pos}.º, dentro de la meta de la directiva. Jornadas restantes: {left}.",
    reach: "Llegar entre los {target} primeros",
    reachFirst: "Llegar al 1.º puesto",
    reachHint:
      "Estás {pos}.º. Puntos para superar al {target}.º: {gap}. Jornadas restantes: {left}.",
    finish: "Terminar entre los {target} primeros",
    finishFirst: "Terminar en el 1.º puesto",
    finishHint: "Es la meta de la directiva. Jornadas de la temporada: {left}.",
    tableGo: "Ver tabla",
    match: "Ganar a {club}",
    matchHint: "Jornada {n}. Tres puntos te acercan a la meta.",
    matchGo: "Preparar partido",
    rest: "Descanso en la jornada {n}",
    restHint: "Tu club no juega ahora. Avanza la jornada para seguir la temporada.",
    restGo: "Avanzar la jornada",
    season: "Cerrar la temporada",
    seasonHint: "Se jugaron todos los partidos. Mira el balance y empieza la próxima temporada.",
    seasonGo: "Ver balance",
    milestoneHint: "Faltan {left} para el próximo hito de la carrera.",
    milestoneGo: "Ver logros",
    milestones:
      "Partidos dirigidos: {n}|Victorias: {n}|Goles marcados: {n}|Trofeos: {n}|Temporadas completas: {n}|Ascensos: {n}|Caja del club: €{n}M|Mayor fichaje: €{n}M",
  },
};
export const objectivesMessages = (lang: Lang) => featureMessages(lang, messages);

/** The order of `milestones`; ids of careerMilestones. */
export const MILESTONE_ORDER = [
  "jogos",
  "vitorias",
  "gols",
  "titulos",
  "temporadas",
  "acessos",
  "caixa",
  "contratacao",
];
