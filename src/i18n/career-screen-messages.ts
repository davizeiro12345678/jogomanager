import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  tutorial: "Tutorial da carreira",
  press: "Coletiva",
  openingTutorial: "Abrindo o tutorial",
  account: "Preferências e conta",
  signOutFailed: "Não foi possível sair da conta agora. Tente de novo.",
  coach: "Seu treinador",
  start: "Sua próxima conquista começa aqui",
  goal: "Meta: {n}º ou melhor",
  loadingCareer: "Carregando sua carreira",
  chooseCareerFile: "Selecionar arquivo de carreira",
  replayLimit:
    "Até 20 partidas da carreira são guardadas no aparelho. Reveja em 3D, troque a câmera e exporte o vídeo.",
  playCareerMatch: "Jogar partida da carreira",
  createCareer: "Criar carreira",
  marketUnavailable: "Não foi possível consultar o mercado",
  tryAgain: "Tentar novamente",
  backToGame: "Voltar ao jogo",
  connectFailed: "Não foi possível conectar",
  connectFailedHint: "Não foi possível concluir a autorização. Tente novamente.",
  smoothMode: "120 FPS",
  smoothModeScale: "3D · 80–100%",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    tutorial: "Career tutorial",
    press: "Press conference",
    openingTutorial: "Opening the tutorial",
    account: "Preferences and account",
    signOutFailed: "You could not be signed out now. Try again.",
    coach: "Your manager",
    start: "Your next achievement starts here",
    goal: "Target: #{n} or better",
    loadingCareer: "Loading your career",
    chooseCareerFile: "Choose a career file",
    replayLimit:
      "Up to 20 career matches are kept on this device. Watch them again in 3D, switch the camera and export the video.",
    playCareerMatch: "Play a career match",
    createCareer: "Create a career",
    marketUnavailable: "The transfer market could not be reached",
    tryAgain: "Try again",
    backToGame: "Back to the game",
    connectFailed: "Could not connect",
    connectFailedHint: "The authorization could not be completed. Try again.",
    smoothMode: "120 FPS",
    smoothModeScale: "3D · 80–100%",
  },
  es: {
    tutorial: "Tutorial de la carrera",
    press: "Rueda de prensa",
    openingTutorial: "Abriendo el tutorial",
    account: "Preferencias y cuenta",
    signOutFailed: "No se pudo cerrar la sesión ahora. Inténtalo de nuevo.",
    coach: "Tu entrenador",
    start: "Tu próximo logro empieza aquí",
    goal: "Meta: {n}.º o mejor",
    loadingCareer: "Cargando tu carrera",
    chooseCareerFile: "Seleccionar archivo de carrera",
    replayLimit:
      "Se guardan hasta 20 partidos de la carrera en este dispositivo. Vuelve a verlos en 3D, cambia la cámara y exporta el video.",
    playCareerMatch: "Jugar un partido de la carrera",
    createCareer: "Crear carrera",
    marketUnavailable: "No se pudo consultar el mercado",
    tryAgain: "Intentar de nuevo",
    backToGame: "Volver al juego",
    connectFailed: "No se pudo conectar",
    connectFailedHint: "No se pudo completar la autorización. Inténtalo de nuevo.",
    smoothMode: "120 FPS",
    smoothModeScale: "3D · 80–100%",
  },
};

export const careerScreenMessages = (lang: Lang) => featureMessages(lang, messages);
