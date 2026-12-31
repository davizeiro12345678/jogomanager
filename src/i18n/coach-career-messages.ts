import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  loading: "Abrindo a sua carreira",
  title: "Carreira de treinador",
  where: "Temporada {season}, rodada {round} · {club}",
  story: "Relações e imprensa",
  gallery: "Galeria de cenas",
  scenesSeen: "Cenas vistas: {seen} de {total}",
  galleryHint: "Rever uma cena não muda o jogo salvo.",
  weekFailed: "Não deu para concluir a semana. A carreira está igual; tente de novo.",
  notKept: "Não deu para guardar a mudança. A carreira está igual; tente de novo.",
  unread: "Não deu para conferir a sua carreira",
  unreadHint: "Nada foi apagado. Confira a internet e tente de novo.",
  retry: "Tentar de novo",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    loading: "Opening your career",
    title: "Manager career",
    where: "Season {season}, round {round} · {club}",
    story: "Relationships and press",
    gallery: "Scene gallery",
    scenesSeen: "Scenes seen: {seen} of {total}",
    galleryHint: "Watching one again does not change the saved game.",
    weekFailed: "The week could not be finished. The career is unchanged; try again.",
    notKept: "The change could not be kept. The career is unchanged; try again.",
    unread: "Your career could not be checked",
    unreadHint: "Nothing was deleted. Check your connection and try again.",
    retry: "Try again",
  },
  es: {
    loading: "Abriendo tu carrera",
    title: "Carrera de entrenador",
    where: "Temporada {season}, jornada {round} · {club}",
    story: "Relaciones y prensa",
    gallery: "Galería de escenas",
    scenesSeen: "Escenas vistas: {seen} de {total}",
    galleryHint: "Volver a ver una no cambia la partida guardada.",
    weekFailed: "No se pudo terminar la semana. La carrera sigue igual; inténtalo de nuevo.",
    notKept: "No se pudo guardar el cambio. La carrera sigue igual; inténtalo de nuevo.",
    unread: "No se pudo comprobar tu carrera",
    unreadHint: "No se borró nada. Revisa la conexión e inténtalo de nuevo.",
    retry: "Intentar de nuevo",
  },
};

export const coachCareerMessages = (lang: Lang) => featureMessages(lang, messages);
