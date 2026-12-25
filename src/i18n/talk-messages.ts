import type { TalkAction, UnhappyReason } from "@/game/unhappy";
import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** The dressing-room talks. `Yes` and `No` are how the player took it. */
const pt = {
  minutos: "Sem minutos",
  minutosWhy: "Está no banco e quer jogar.",
  oferta: "Quer sair",
  ofertaWhy: "Queria sair e você barrou a transferência.",
  salario: "Salário baixo",
  salarioWhy: "Rende como titular e ganha abaixo da média.",
  moral: "Moral baixa",
  moralWhy: "Anda abatido e rende abaixo do normal.",
  promessa: "Promessa quebrada",
  promessaWhy: "Você prometeu minutos e não cumpriu.",

  elogiar: "Elogiar em público",
  elogiarYes: "{name} gostou do elogio e treinou sorrindo. Moral +8.",
  elogiarNo: "{name} achou papo furado: “Quero jogar, não ouvir elogio.” Moral -3.",
  prometer: "Prometer titularidade",
  prometerYes: "{name} aceitou, mas cobra: titular nos próximos três jogos. Moral +10.",
  prometerNo: "{name} não acredita mais em promessa: “Quero por escrito.” Moral -4.",
  multar: "Multar e cobrar",
  multarYes: "{name} aceitou a bronca e o grupo entendeu o recado. Moral +4.",
  multarNo: "{name} explodiu: “Me multa? Então me vende!” Moral -8.",
  liberar: "Liberar para negociar",
  liberarYes: "{name} agradeceu. Agora é esperar uma proposta. Moral +6.",
};
type Keys = keyof typeof pt;

const messages: FeatureMessages<Keys> = {
  pt,
  en: {
    minutos: "No minutes",
    minutosWhy: "He is on the bench and wants to play.",
    oferta: "Wants to leave",
    ofertaWhy: "He wanted to leave and you blocked the transfer.",
    salario: "Low wage",
    salarioWhy: "He performs like a starter and earns below average.",
    moral: "Low morale",
    moralWhy: "He is down and playing below his level.",
    promessa: "Broken promise",
    promessaWhy: "You promised him minutes and did not deliver.",

    elogiar: "Praise in public",
    elogiarYes: "{name} liked the praise and trained with a smile. Morale +8.",
    elogiarNo: "{name} was not convinced: “I want to play, not hear praise.” Morale -3.",
    prometer: "Promise a starting place",
    prometerYes: "{name} accepted, but expects to start the next three matches. Morale +10.",
    prometerNo: "{name} no longer believes in promises: “I want it in writing.” Morale -4.",
    multar: "Fine and demand more",
    multarYes: "{name} took the telling-off and the group got the message. Morale +4.",
    multarNo: "{name} blew up: “You fine me? Then sell me!” Morale -8.",
    liberar: "Allow him to negotiate",
    liberarYes: "{name} thanked you. Now wait for an offer. Morale +6.",
  },
  es: {
    minutos: "Sin minutos",
    minutosWhy: "Está en el banquillo y quiere jugar.",
    oferta: "Quiere salir",
    ofertaWhy: "Quería salir y bloqueaste el traspaso.",
    salario: "Salario bajo",
    salarioWhy: "Rinde como titular y gana por debajo de la media.",
    moral: "Moral baja",
    moralWhy: "Está abatido y rinde por debajo de lo normal.",
    promessa: "Promesa rota",
    promessaWhy: "Le prometiste minutos y no cumpliste.",

    elogiar: "Elogiar en público",
    elogiarYes: "A {name} le gustó el elogio y entrenó sonriendo. Moral +8.",
    elogiarNo: "{name} no se lo creyó: “Quiero jugar, no oír elogios.” Moral -3.",
    prometer: "Prometer titularidad",
    prometerYes: "{name} aceptó, pero exige ser titular en los próximos tres partidos. Moral +10.",
    prometerNo: "{name} ya no cree en promesas: “Lo quiero por escrito.” Moral -4.",
    multar: "Multar y exigir",
    multarYes: "{name} aceptó la bronca y el grupo entendió el mensaje. Moral +4.",
    multarNo: "{name} estalló: “¿Me multas? ¡Entonces véndeme!” Moral -8.",
    liberar: "Permitirle negociar",
    liberarYes: "{name} lo agradeció. Ahora toca esperar una oferta. Moral +6.",
  },
};
export type TalkMessages = Readonly<Record<Keys, string>>;
export const talkMessages = (lang: Lang) => featureMessages(lang, messages);

export const complaint = (reason: UnhappyReason, words: TalkMessages) =>
  [words[reason], words[`${reason}Why`]] as const;
/** Being allowed to leave is never refused, so it has no `No`. */
export const talkAnswer = (action: TalkAction, ok: boolean, words: TalkMessages) =>
  action === "liberar" ? words.liberarYes : words[`${action}${ok ? "Yes" : "No"}` as const];
