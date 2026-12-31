import type { CameraMode } from "@/game/camera-modes";
import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** The name of each camera, short enough for a button on a phone. */
const names: FeatureMessages<CameraMode> = {
  pt: {
    broadcast: "TV",
    director: "Diretor",
    cinematic: "Cinema",
    rail: "Trilho",
    player: "Jogador",
    goal: "Gol",
    tactical: "Tática",
    skycam: "Aérea",
    sideline: "Lateral",
    behind: "Atrás",
    fan: "Torcida",
  },
  en: {
    broadcast: "TV",
    director: "Director",
    cinematic: "Cinema",
    rail: "Rail",
    player: "Player",
    goal: "Goal",
    tactical: "Tactical",
    skycam: "Aerial",
    sideline: "Sideline",
    behind: "Behind",
    fan: "Crowd",
  },
  es: {
    broadcast: "TV",
    director: "Director",
    cinematic: "Cine",
    rail: "Riel",
    player: "Jugador",
    goal: "Gol",
    tactical: "Táctica",
    skycam: "Aérea",
    sideline: "Banda",
    behind: "Detrás",
    fan: "Afición",
  },
};

export const cameraNames = (lang: Lang) => featureMessages(lang, names);
