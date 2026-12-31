import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  alive: "Copas que você ainda disputa: {list}.",
  over: "Você não está em nenhuma copa no momento.",
  run: "Sua campanha",
  toPlay: "A jogar",
  pens: "Pênaltis: {a}–{b}",
  groupMatch: "Grupo {name}, rodada {n}",
  games: "{stage} · jogos: {n}",
  groups: "Grupos",
  format: "Sobre o formato",
  prematch: "Ver pré-jogo",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    alive: "Cups you are still in: {list}.",
    over: "You are not in any cup right now.",
    run: "Your run",
    toPlay: "To be played",
    pens: "Penalties: {a}–{b}",
    groupMatch: "Group {name}, round {n}",
    games: "{stage} · matches: {n}",
    groups: "Groups",
    format: "About the format",
    prematch: "See the build-up",
  },
  es: {
    alive: "Copas que aún disputas: {list}.",
    over: "No estás en ninguna copa en este momento.",
    run: "Tu camino",
    toPlay: "Por jugar",
    pens: "Penales: {a}–{b}",
    groupMatch: "Grupo {name}, jornada {n}",
    games: "{stage} · partidos: {n}",
    groups: "Grupos",
    format: "Sobre el formato",
    prematch: "Ver la previa",
  },
};

export const cupPathMessages = (lang: Lang) => featureMessages(lang, messages);
