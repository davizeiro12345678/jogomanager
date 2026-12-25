import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

type MatchReportMessage =
  | "title"
  | "bestPlayer"
  | "summary"
  | "ratings"
  | "shots"
  | "matchLog"
  | "possession"
  | "onTarget"
  | "fouls"
  | "noGoals"
  | "penalties"
  | "goals"
  | "assists"
  | "passes"
  | "tackles"
  | "saves"
  | "shot_goal"
  | "shot_saved"
  | "shot_off"
  | "backToClub"
  | "advancing";

const messages: FeatureMessages<MatchReportMessage> = {
  pt: {
    title: "Fim de jogo",
    bestPlayer: "Melhor em campo",
    summary: "Resumo",
    ratings: "Notas",
    shots: "Chutes",
    matchLog: "Súmula",
    possession: "Posse",
    onTarget: "No gol",
    fouls: "Faltas",
    noGoals: "Sem gols na partida.",
    penalties: "Pênaltis",
    goals: "Gols",
    assists: "Assistências",
    passes: "Passes",
    tackles: "Desarmes",
    saves: "Defesas",
    shot_goal: "Gol",
    shot_saved: "Defendido",
    shot_off: "Para fora",
    backToClub: "Voltar à central",
    advancing: "Guardando o resultado…",
  },
  en: {
    title: "Full time",
    bestPlayer: "Player of the match",
    summary: "Summary",
    ratings: "Ratings",
    shots: "Shots",
    matchLog: "Match log",
    possession: "Possession",
    onTarget: "On target",
    fouls: "Fouls",
    noGoals: "No goals scored.",
    penalties: "Penalties",
    goals: "Goals",
    assists: "Assists",
    passes: "Passes",
    tackles: "Tackles",
    saves: "Saves",
    shot_goal: "Goal",
    shot_saved: "Saved",
    shot_off: "Off target",
    backToClub: "Back to the club hub",
    advancing: "Saving the result…",
  },
  es: {
    title: "Final del partido",
    bestPlayer: "Mejor jugador del partido",
    summary: "Resumen",
    ratings: "Notas",
    shots: "Tiros",
    matchLog: "Acta",
    possession: "Posesión",
    onTarget: "A puerta",
    fouls: "Faltas",
    noGoals: "No hubo goles.",
    penalties: "Penales",
    goals: "Goles",
    assists: "Asistencias",
    passes: "Pases",
    tackles: "Entradas",
    saves: "Paradas",
    shot_goal: "Gol",
    shot_saved: "Atajado",
    shot_off: "Fuera",
    backToClub: "Volver al centro del club",
    advancing: "Guardando el resultado…",
  },
};

export const matchReportMessages = (lang: Lang) => featureMessages(lang, messages);
