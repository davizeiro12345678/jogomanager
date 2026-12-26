import type { MatchEligibilityCode } from "@/game/match-eligibility";
import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** Why a match cannot start, by the code of the rule that stopped it. */
const pt = {
  title: "Falta arrumar a escalação",
  injury: "Há titulares lesionados. Troque quem não pode jogar.",
  suspension: "Há titulares suspensos. Troque quem não pode jogar.",
  "lineup-count": "Escolha 11 titulares para entrar em campo.",
  goalkeeper: "O time está sem goleiro. Escale um entre os titulares.",
  "duplicate-id": "O mesmo jogador aparece duas vezes. Escolha outro para uma das vagas.",
  "club-mismatch": "Um dos escalados não é mais do seu clube. Escolha outro para a vaga.",
  "invalid-player": "Um dos escalados não está mais disponível. Escolha outro para a vaga.",
  injured: "lesionado, volta em {n} semanas",
  injuredOne: "lesionado, volta em 1 semana",
  suspended: "suspenso neste jogo",
  fix: "Ir para o elenco",
  set: "Montar a escalação",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "The line-up needs fixing",
    injury: "Some starters are injured. Replace those who cannot play.",
    suspension: "Some starters are suspended. Replace those who cannot play.",
    "lineup-count": "Choose 11 starters to take the pitch.",
    goalkeeper: "The team has no goalkeeper. Put one among the starters.",
    "duplicate-id": "The same player appears twice. Choose someone else for one of the places.",
    "club-mismatch": "One of the players has left your club. Choose someone else for the place.",
    "invalid-player":
      "One of the players is no longer available. Choose someone else for the place.",
    injured: "injured, back in {n} weeks",
    injuredOne: "injured, back in 1 week",
    suspended: "suspended for this match",
    fix: "Go to the squad",
    set: "Set the line-up",
  },
  es: {
    title: "Hay que arreglar la alineación",
    injury: "Hay titulares lesionados. Cambia a quien no puede jugar.",
    suspension: "Hay titulares suspendidos. Cambia a quien no puede jugar.",
    "lineup-count": "Elige 11 titulares para salir a la cancha.",
    goalkeeper: "El equipo no tiene portero. Pon uno entre los titulares.",
    "duplicate-id": "El mismo jugador aparece dos veces. Elige a otro para uno de los puestos.",
    "club-mismatch": "Uno de los elegidos ya no es de tu club. Elige a otro para el puesto.",
    "invalid-player": "Uno de los elegidos ya no está disponible. Elige a otro para el puesto.",
    injured: "lesionado, vuelve en {n} semanas",
    injuredOne: "lesionado, vuelve en 1 semana",
    suspended: "suspendido en este partido",
    fix: "Ir al plantel",
    set: "Armar la alineación",
  },
};

// A new rule needs its sentence here.
type Explained = Record<MatchEligibilityCode, string>;
export const lineupBlockedMessages = (lang: Lang): Record<keyof typeof pt, string> & Explained =>
  featureMessages(lang, messages);
