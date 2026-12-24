import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  loading: "Abrindo a sua carreira",
  title: "Carreira de treinador",
  where: "Temporada {season}, rodada {round} · {club}",
  areas: "Áreas da carreira",
  decisions: "Decisões",
  week: "Trabalho da semana",
  club: "Situação do clube",
  table: "Classificação",
  story: "Relações e imprensa",
  results: "Resultados",
  scenes: "Cenas",
  gallery: "Galeria de cenas",
  galleryHint:
    "{seen} de {total} cenas vistas nesta carreira. Rever uma cena não muda o jogo salvo.",
  weekFailed: "Não deu para concluir a semana. A carreira está igual; tente de novo.",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    loading: "Opening your career",
    title: "Manager career",
    where: "Season {season}, round {round} · {club}",
    areas: "Career areas",
    decisions: "Decisions",
    week: "Work of the week",
    club: "Club situation",
    table: "Standings",
    story: "Relationships and press",
    results: "Results",
    scenes: "Scenes",
    gallery: "Scene gallery",
    galleryHint:
      "{seen} of {total} scenes seen in this career. Watching one again does not change the saved game.",
    weekFailed: "The week could not be finished. The career is unchanged; try again.",
  },
  es: {
    loading: "Abriendo tu carrera",
    title: "Carrera de entrenador",
    where: "Temporada {season}, jornada {round} · {club}",
    areas: "Áreas de la carrera",
    decisions: "Decisiones",
    week: "Trabajo de la semana",
    club: "Situación del club",
    table: "Clasificación",
    story: "Relaciones y prensa",
    results: "Resultados",
    scenes: "Escenas",
    gallery: "Galería de escenas",
    galleryHint:
      "{seen} de {total} escenas vistas en esta carrera. Volver a ver una no cambia la partida guardada.",
    weekFailed: "No se pudo terminar la semana. La carrera sigue igual; inténtalo de nuevo.",
  },
};

export const coachCareerMessages = (lang: Lang) => featureMessages(lang, messages);
