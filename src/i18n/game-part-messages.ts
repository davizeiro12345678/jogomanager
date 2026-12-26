import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** Words of small parts of the game that have no catalogue of their own. */
const pt = {
  quickHeading: "{title}: {home} x {away}",

  athleteModel: "Modelo 3D de {name}",
  athlete: "atleta",
  athleteUnavailable: "Prévia 3D indisponível neste aparelho.",

  studios: "Estúdios visuais",
  players: "Jogadores",
  cinema: "Cinema",
  playersTitle: "Estúdio de jogadores",
  cinemaTitle: "Cinema da carreira",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    quickHeading: "{title}: {home} v {away}",

    athleteModel: "3D model of {name}",
    athlete: "the player",
    athleteUnavailable: "The 3D preview is not available on this device.",

    studios: "Visual studios",
    players: "Players",
    cinema: "Cinema",
    playersTitle: "Player studio",
    cinemaTitle: "Career cinema",
  },
  es: {
    quickHeading: "{title}: {home} x {away}",

    athleteModel: "Modelo 3D de {name}",
    athlete: "futbolista",
    athleteUnavailable: "La vista previa en 3D no está disponible en este dispositivo.",

    studios: "Estudios visuales",
    players: "Jugadores",
    cinema: "Cine",
    playersTitle: "Estudio de jugadores",
    cinemaTitle: "Cine de la carrera",
  },
};

export const gamePartMessages = (lang: Lang) => featureMessages(lang, messages);
