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
  | "shotLegend"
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
    shotLegend: "Verde: gol · amarelo: defendido · cinza: para fora.",
    backToClub: "Voltar à central",
    advancing: "Processando…",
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
    shotLegend: "Green: goal · yellow: saved · grey: off target.",
    backToClub: "Back to the club hub",
    advancing: "Processing…",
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
    shotLegend: "Verde: gol · amarillo: atajado · gris: fuera.",
    backToClub: "Volver al centro del club",
    advancing: "Procesando…",
  },
};

export const matchReportMessages = (lang: Lang) => featureMessages(lang, messages);
