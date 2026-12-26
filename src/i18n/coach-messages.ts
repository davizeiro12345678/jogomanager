import type { WeekActionId } from "@/game/season-mode";
import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  board: "Diretoria",

  desk: "Mesa de decisões",
  review: "Última avaliação da diretoria",
  choose: "Escolha como conduzir a situação",
  skip: "Você pode avançar sem responder. A decisão confirmada fica no histórico da rodada.",
  confirm: "Confirmar decisão",
  quiet: "Nenhuma decisão urgente nesta rodada.",

  week: "Trabalho da semana",
  focus: "Foco da semana",
  effectHint: "O resultado e o desgaste ainda podem mudar estes valores.",
  dMorale: "Moral",
  dCondition: "Condição",
  dForm: "Forma",
  dPressure: "Pressão",
  running: "Resolvendo a rodada…",
  sacked: "Você está sem clube. Veja as propostas na diretoria para voltar ao comando.",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    board: "Board",

    desk: "Decision desk",
    review: "The board's latest review",
    choose: "Choose how to handle it",
    skip: "You can move on without answering. A confirmed decision stays in the round's record.",
    confirm: "Confirm decision",
    quiet: "No urgent decision this round.",

    week: "The week's work",
    focus: "Focus of the week",
    effectHint: "The result and the wear can still change these figures.",
    dMorale: "Morale",
    dCondition: "Condition",
    dForm: "Form",
    dPressure: "Pressure",
    running: "Playing the round…",
    sacked: "You have no club. See the offers with the board to take charge again.",
  },
  es: {
    board: "Directiva",

    desk: "Mesa de decisiones",
    review: "Última evaluación de la directiva",
    choose: "Elige cómo llevar la situación",
    skip: "Puedes avanzar sin responder. La decisión confirmada queda en el historial de la jornada.",
    confirm: "Confirmar decisión",
    quiet: "Ninguna decisión urgente en esta jornada.",

    week: "Trabajo de la semana",
    focus: "Enfoque de la semana",
    effectHint: "El resultado y el desgaste aún pueden cambiar estos valores.",
    dMorale: "Moral",
    dCondition: "Condición",
    dForm: "Forma",
    dPressure: "Presión",
    running: "Resolviendo la jornada…",
    sacked: "Estás sin club. Mira las ofertas en la directiva para volver al mando.",
  },
};

/** The week's focuses are written in Portuguese in season-mode.ts. */
const ACTIONS: Readonly<
  Record<"en" | "es", Readonly<Record<WeekActionId, readonly [string, string]>>>
> = {
  en: {
    "treino-tatico": ["Tactical training", "Positioning and build-up. Better understanding."],
    "treino-fisico": ["Fitness training", "Gym and stamina. More condition, a small risk of wear."],
    "treino-finalizacao": ["Finishing practice", "Shots and crosses. A sharper attack this round."],
    conversa: ["Talk with the squad", "Lifts the group's spirits. More morale for everyone."],
    imprensa: ["Press conference", "Shields the group. Less pressure and happier fans."],
    descanso: ["Light week", "Rests the squad. More condition and less injury risk."],
    comissao: ["Staff meeting", "Lines up assistants and doctors. An even gain."],
  },
  es: {
    "treino-tatico": ["Entrenamiento táctico", "Colocación y salida de balón. Más entendimiento."],
    "treino-fisico": [
      "Entrenamiento físico",
      "Gimnasio y resistencia. Más condición, algo de desgaste.",
    ],
    "treino-finalizacao": [
      "Práctica de definición",
      "Tiros y centros. Ataque más afilado esta jornada.",
    ],
    conversa: ["Charla con la plantilla", "Levanta el ánimo. Sube la moral de todos."],
    imprensa: ["Rueda de prensa", "Protege al grupo. Menos presión y afición más contenta."],
    descanso: ["Semana ligera", "Descansa a la plantilla. Más condición y menos riesgo de lesión."],
    comissao: ["Reunión con el cuerpo técnico", "Alinea a asistentes y médicos. Mejora pareja."],
  },
};

export const coachMessages = (lang: Lang) => featureMessages(lang, messages);
export const weekActionWords = (
  action: { id: WeekActionId; label: string; desc: string },
  locale: "pt" | "en" | "es",
) => (locale === "pt" ? ([action.label, action.desc] as const) : ACTIONS[locale][action.id]);
