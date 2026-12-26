import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  line: "Temporada {season} · Rodada {round} · Notícias: {n}",
  round: "Rodada {n}",
  subject: "Assunto",
  all: "Tudo",
  results: "Resultados e prêmios",
  market: "Mercado",
  absences: "Lesões e cartões",
  club: "Clube",
  offer: "Responder proposta",
  squad: "Ver no elenco",
  job: "Ver convite",
  press: "Ir para a carreira",
  older: "Mostrar rodadas anteriores",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    line: "Season {season} · Round {round} · Stories: {n}",
    round: "Round {n}",
    subject: "Subject",
    all: "All",
    results: "Results and prizes",
    market: "Transfers",
    absences: "Injuries and cards",
    club: "Club",
    offer: "Answer the offer",
    squad: "See in the squad",
    job: "See the invitation",
    press: "Go to the career",
    older: "Show earlier rounds",
  },
  es: {
    line: "Temporada {season} · Jornada {round} · Noticias: {n}",
    round: "Jornada {n}",
    subject: "Tema",
    all: "Todo",
    results: "Resultados y premios",
    market: "Mercado",
    absences: "Lesiones y tarjetas",
    club: "Club",
    offer: "Responder a la oferta",
    squad: "Ver en la plantilla",
    job: "Ver invitación",
    press: "Ir a la carrera",
    older: "Mostrar jornadas anteriores",
  },
};

export const newsRoomMessages = (lang: Lang) => featureMessages(lang, messages);
