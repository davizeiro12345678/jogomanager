import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** The blocks of the visual settings page that open on demand, and its status line. */
const pt = {
  now: "Acabamento: {name}. Fica neste aparelho e vale para todas as partidas.",
  nowAuto: "Acabamento: automático. O jogo escolhe a qualidade para este aparelho.",
  nowCustom: "Acabamento: ajustes seus. Fica neste aparelho e vale para todas as partidas.",
  fine: "Ajuste fino da imagem",
  fineHint: "Qualidade, grama, torcida, sombras e efeitos, um por um.",
  world: "Clima, horário e gramado",
  worldHint: "Tempo, hora do dia, vento, cor da grama e placas do estádio.",
  byClub: "Corte por clube",
  byClubHint: "O desenho da grama na casa de cada time da sua liga.",
  athletes: "Laboratório de atletas",
  athletesHint: "Um jogador em 3D, de perto. Só é baixado quando você abre.",
  scenes: "Cenas da carreira",
  scenesHint: "Todas as cenas em 3D para rever. Nada aqui muda a sua carreira.",
  pickScene: "Escolha uma cena",
  sceneCount: "{n} cenas",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    now: "Finish: {name}. It stays on this device and applies to every match.",
    nowAuto: "Finish: automatic. The game picks the quality for this device.",
    nowCustom: "Finish: your own settings. It stays on this device and applies to every match.",
    fine: "Fine image settings",
    fineHint: "Quality, grass, crowd, shadows and effects, one by one.",
    world: "Weather, time and pitch",
    worldHint: "Weather, time of day, wind, grass colour and stadium boards.",
    byClub: "Cut by club",
    byClubHint: "The grass design at the home of each team in your league.",
    athletes: "Player laboratory",
    athletesHint: "One player in 3D, up close. Downloaded only when you open it.",
    scenes: "Career scenes",
    scenesHint: "Every 3D scene to watch again. Nothing here changes your career.",
    pickScene: "Choose a scene",
    sceneCount: "{n} scenes",
  },
  es: {
    now: "Acabado: {name}. Se guarda en este dispositivo y vale para todos los partidos.",
    nowAuto: "Acabado: automático. El juego elige la calidad para este dispositivo.",
    nowCustom:
      "Acabado: tus propios ajustes. Se guarda en este dispositivo y vale para todos los partidos.",
    fine: "Ajuste fino de la imagen",
    fineHint: "Calidad, césped, público, sombras y efectos, uno por uno.",
    world: "Clima, horario y césped",
    worldHint: "Clima, hora del día, viento, color del césped y vallas del estadio.",
    byClub: "Corte por club",
    byClubHint: "El dibujo del césped en la casa de cada equipo de tu liga.",
    athletes: "Laboratorio de jugadores",
    athletesHint: "Un jugador en 3D, de cerca. Solo se descarga cuando lo abres.",
    scenes: "Escenas de la carrera",
    scenesHint: "Todas las escenas en 3D para volver a ver. Nada aquí cambia tu carrera.",
    pickScene: "Elige una escena",
    sceneCount: "{n} escenas",
  },
};

export const visualSectionsMessages = (lang: Lang) => featureMessages(lang, messages);
