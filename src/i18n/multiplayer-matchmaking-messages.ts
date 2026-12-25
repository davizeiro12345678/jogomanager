import type { Lang } from "./locale-catalog";
import { featureMessages, type FeatureMessages } from "./feature-messages";

const pt = {
  title: "Encontrar adversário",
  description: "O jogo procura um adversário online e abre a sala para vocês.",
  mode: "Tipo de partida",
  casual: "Casual",
  ranked: "Ranqueada",
  join: "Procurar partida",
  cancel: "Cancelar busca",
  waiting: "Procurando adversário. A busca pode levar alguns instantes.",
  reserved: "Adversário encontrado. Preparando a partida.",
  unavailable: "A busca por adversário não está disponível agora.",
  error: "Não foi possível atualizar a busca. Tente de novo.",
  matched: "Partida encontrada. Abrindo a sala.",
};
export const MULTIPLAYER_MATCHMAKING_MESSAGES: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "Find an opponent",
    description: "The game looks for an online opponent and opens the room for you both.",
    mode: "Match type",
    casual: "Casual",
    ranked: "Ranked",
    join: "Find a match",
    cancel: "Cancel search",
    waiting: "Looking for an opponent. This may take a moment.",
    reserved: "Opponent found. Preparing the match.",
    unavailable: "The opponent search is not available right now.",
    error: "The search could not be updated. Try again.",
    matched: "Match found. Opening the room.",
  },
  es: {
    title: "Encontrar rival",
    description: "El juego busca un rival en línea y abre la sala para ustedes.",
    mode: "Tipo de partido",
    casual: "Casual",
    ranked: "Clasificatoria",
    join: "Buscar partida",
    cancel: "Cancelar búsqueda",
    waiting: "Buscando un rival. Esto puede tardar un momento.",
    reserved: "Rival encontrado. Preparando la partida.",
    unavailable: "La búsqueda de rival no está disponible ahora.",
    error: "No se pudo actualizar la búsqueda. Inténtalo de nuevo.",
    matched: "Partida encontrada. Abriendo la sala.",
  },
};
export const multiplayerMatchmakingMessages = (lang: Lang) =>
  featureMessages(lang, MULTIPLAYER_MATCHMAKING_MESSAGES);
