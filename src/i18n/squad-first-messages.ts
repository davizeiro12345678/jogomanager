import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** What the squad page says first: the one case to settle, and how to get there. */
const pt = {
  status: "{n} jogadores, {ok} prontos para jogar · {formation}",
  statusOne: "{n} jogadores, 1 pronto para jogar · {formation}",
  outOne: "{name} está na equipe e não pode jogar",
  outOneHint: "Escolha quem entra antes da próxima partida.",
  outMany: "{n} titulares não podem jogar",
  outManyHint: "{names}. Escolha quem entra antes da próxima partida.",
  choose: "Escolher quem entra",
  unhappy: "Insatisfação no vestiário: {name}",
  othersOne: "Mais 1 jogador também reclama.",
  othersMany: "Mais {n} jogadores também reclamam.",
  talk: "Abrir a conversa",
  urgent: "urgente",
  services: "Serviços com moedas",
  servicesHint: "Evolução de jogadores, estádio e contratos. Nada aqui é obrigatório.",
  servicesInjured:
    "Recuperação de lesões, evolução de jogadores, estádio e contratos. Nada aqui é obrigatório.",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    status: "{n} players, {ok} ready to play · {formation}",
    statusOne: "{n} players, 1 ready to play · {formation}",
    outOne: "{name} is in the team and cannot play",
    outOneHint: "Choose who comes in before the next match.",
    outMany: "{n} starters cannot play",
    outManyHint: "{names}. Choose who comes in before the next match.",
    choose: "Choose who comes in",
    unhappy: "Unhappy in the dressing room: {name}",
    othersOne: "1 more player is also complaining.",
    othersMany: "{n} more players are also complaining.",
    talk: "Open the talk",
    urgent: "urgent",
    services: "Services paid in coins",
    servicesHint: "Player growth, stadium and contracts. Nothing here is required.",
    servicesInjured:
      "Injury recovery, player growth, stadium and contracts. Nothing here is required.",
  },
  es: {
    status: "{n} jugadores, {ok} listos para jugar · {formation}",
    statusOne: "{n} jugadores, 1 listo para jugar · {formation}",
    outOne: "{name} está en el equipo y no puede jugar",
    outOneHint: "Elige quién entra antes del próximo partido.",
    outMany: "{n} titulares no pueden jugar",
    outManyHint: "{names}. Elige quién entra antes del próximo partido.",
    choose: "Elegir quién entra",
    unhappy: "Descontento en el vestuario: {name}",
    othersOne: "1 jugador más también se queja.",
    othersMany: "{n} jugadores más también se quejan.",
    talk: "Abrir la charla",
    urgent: "urgente",
    services: "Servicios con monedas",
    servicesHint: "Desarrollo de jugadores, estadio y contratos. Nada aquí es obligatorio.",
    servicesInjured:
      "Recuperación de lesiones, desarrollo de jugadores, estadio y contratos. Nada aquí es obligatorio.",
  },
};

export type SquadFirstMessages = Record<keyof typeof pt, string>;
export const squadFirstMessages = (lang: Lang): SquadFirstMessages =>
  featureMessages(lang, messages);
