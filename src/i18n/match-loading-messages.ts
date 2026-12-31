import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

export const MATCH_LOADING_TIPS = ["cameraTip", "graphicsTip", "speedTip"] as const;
export const CAREER_LOADING_TIPS = [
  ...MATCH_LOADING_TIPS,
  "halftimeTip",
  "substitutionsTip",
] as const;

type LoadingMessage =
  | "title"
  | "downloading"
  | "offline"
  | "slow"
  | "tip"
  | "starting3D"
  | "failed3D"
  | (typeof CAREER_LOADING_TIPS)[number];

const messages: FeatureMessages<LoadingMessage> = {
  pt: {
    title: "Preparando o estádio",
    downloading: "Baixando os gráficos da partida.",
    offline: "Sem internet. O download continua assim que a conexão voltar.",
    slow: "Sua conexão está lenta. Os gráficos da partida ainda estão sendo baixados.",
    tip: "Dica:",
    starting3D: "Preparando o estádio 3D…",
    failed3D: "Os gráficos 3D não iniciaram. Os controles e o placar continuam disponíveis.",
    cameraTip: "Troque a câmera durante o jogo: transmissão, cinema, tática ou imersão.",
    halftimeTip: "No intervalo, a conversa com o elenco mexe no moral e no fôlego do time.",
    substitutionsTip: "Jogadores cansados rendem menos: use as substituições no segundo tempo.",
    graphicsTip: "Em aparelhos mais simples, o jogo baixa os gráficos sozinho para ficar fluido.",
    speedTip: "Acelere a partida em até 8x quando quiser chegar logo ao apito final.",
  },
  en: {
    title: "Preparing the stadium",
    downloading: "Downloading match graphics.",
    offline: "You're offline. The download will resume when you reconnect.",
    slow: "Your connection is slow. Match graphics are still downloading.",
    tip: "Tip:",
    starting3D: "Preparing the 3D stadium…",
    failed3D: "3D graphics couldn't start. The controls and scoreboard are still available.",
    cameraTip: "Switch cameras during the match: broadcast, cinematic, tactical or immersive.",
    halftimeTip: "A halftime team talk can affect your squad's morale and stamina.",
    substitutionsTip: "Tired players perform worse. Use substitutions in the second half.",
    graphicsTip: "The game lowers graphics settings automatically on less powerful devices.",
    speedTip: "Speed up the match up to 8x to reach the final whistle sooner.",
  },
  es: {
    title: "Preparando el estadio",
    downloading: "Descargando los gráficos del partido.",
    offline: "Sin conexión. La descarga continuará cuando vuelvas a conectarte.",
    slow: "Tu conexión es lenta. Los gráficos del partido aún se están descargando.",
    tip: "Consejo:",
    starting3D: "Preparando el estadio 3D…",
    failed3D: "Los gráficos 3D no se iniciaron. Los controles y el marcador siguen disponibles.",
    cameraTip: "Cambia de cámara durante el partido: retransmisión, cine, táctica o inmersión.",
    halftimeTip: "La charla del descanso puede influir en la moral y la resistencia del equipo.",
    substitutionsTip: "Los jugadores cansados rinden menos. Haz cambios en la segunda parte.",
    graphicsTip: "El juego reduce los ajustes gráficos automáticamente en equipos menos potentes.",
    speedTip: "Acelera el partido hasta 8x para llegar antes al pitido final.",
  },
};

export const matchLoadingMessages = (lang: Lang) => featureMessages(lang, messages);
