import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  title: "Ranking de atividade",
  hint: "Tempo de jogo da semana, com a página aberta e em uso.",
  signIn: "Entre na sua conta para escolher se quer aparecer no ranking público.",
  choice: "Aparecer no ranking é opcional",
  choiceText:
    "Quem participa mostra a todos o nome do treinador, o clube e os números somados da atividade.",
  join: "Participar",
  leave: "Sair do ranking",
  total: "Seu tempo",
  week: "Nesta semana",
  streak: "Dias seguidos",
  loading: "Carregando ranking",
  empty: "Ninguém entrou no ranking nesta semana.",
  failed: "O ranking está temporariamente indisponível.",
  retry: "Tentar de novo",
  notSaved: "Não foi possível salvar sua escolha agora.",
  noClub: "Clube não informado",
  coach: "Treinador",
  hours: "{h} h {m} min",
  minutes: "{m} min",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "Activity ranking",
    hint: "This week's playing time, with the page open and in use.",
    signIn: "Sign in to choose whether to appear in the public ranking.",
    choice: "Appearing in the ranking is optional",
    choiceText:
      "Whoever takes part shows everyone the coach's name, the club and their activity totals.",
    join: "Take part",
    leave: "Leave the ranking",
    total: "Your time",
    week: "This week",
    streak: "Days in a row",
    loading: "Loading the ranking",
    empty: "Nobody joined the ranking this week.",
    failed: "The ranking is temporarily unavailable.",
    retry: "Try again",
    notSaved: "Your choice could not be saved right now.",
    noClub: "Club not given",
    coach: "Coach",
    hours: "{h} h {m} min",
    minutes: "{m} min",
  },
  es: {
    title: "Ranking de actividad",
    hint: "Tiempo de juego de la semana, con la página abierta y en uso.",
    signIn: "Entra en tu cuenta para elegir si quieres aparecer en el ranking público.",
    choice: "Aparecer en el ranking es opcional",
    choiceText:
      "Quien participa muestra a todos el nombre del entrenador, el club y los totales de la actividad.",
    join: "Participar",
    leave: "Salir del ranking",
    total: "Tu tiempo",
    week: "Esta semana",
    streak: "Días seguidos",
    loading: "Cargando el ranking",
    empty: "Nadie entró en el ranking esta semana.",
    failed: "El ranking no está disponible por el momento.",
    retry: "Intentar de nuevo",
    notSaved: "No se pudo guardar tu elección ahora.",
    noClub: "Club no informado",
    coach: "Entrenador",
    hours: "{h} h {m} min",
    minutes: "{m} min",
  },
};

export const activityMessages = (lang: Lang) => featureMessages(lang, messages);
