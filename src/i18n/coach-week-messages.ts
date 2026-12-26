import type { InterviewType } from "@/game/career-world-types";
import type { WeekActionId } from "@/game/season-mode";
import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** The focuses `suggestedWeekAction` can name, each with the figure that calls for it. */
type Suggested = Extract<WeekActionId, "descanso" | "conversa" | "imprensa" | "treino-tatico">;

type Key =
  | "chosen"
  | "advised"
  | `why_${Suggested}`
  | "fromTo"
  | "pressureNote"
  | "advance"
  | "numbers"
  | "history"
  | "position"
  | "place"
  | "goal"
  | "onTarget"
  | "offTarget"
  | "trust"
  | "trustHint"
  | "morale"
  | "moraleHint"
  | "good"
  | "warn"
  | "bad"
  | "last"
  | "lastHint"
  | "noMatch"
  | "tabImage"
  | "noInterview"
  | "others"
  | "othersHint"
  | `when_${InterviewType}`;

const messages: FeatureMessages<Key> = {
  pt: {
    chosen: "Foco escolhido",
    advised: "Indicado",
    why_descanso: "Indicado: semana leve. A condição média está em {n}%, abaixo de 65%.",
    why_conversa: "Indicado: conversa com o elenco. A moral média está em {n}%, abaixo de 60%.",
    why_imprensa: "Indicado: coletiva de imprensa. A pressão está em {n}%, e pesa a partir de 70%.",
    "why_treino-tatico": "Indicado: treino tático. Condição, moral e pressão estão em ordem.",
    fromTo: "de {a} para {b}",
    pressureNote: "Antes da partida. Pressão menor é melhor.",
    advance: "Avançar rodada",
    numbers: "Como está o clube",
    history: "Histórico completo",
    position: "Posição",
    place: "{n}º",
    goal: "Objetivo: {n}º ou melhor",
    onTarget: "No objetivo",
    offTarget: "Fora do objetivo",
    trust: "Confiança da diretoria",
    trustHint: "Pressão: {n}%, menor é melhor",
    morale: "Moral do elenco",
    moraleHint: "Condição física: {n}%",
    good: "Boa",
    warn: "Média",
    bad: "Baixa",
    last: "Últimos cinco",
    lastHint: "Vitórias, empates e derrotas",
    noMatch: "Avance a primeira rodada",
    tabImage: "Imagem",
    noInterview: "Nenhum assunto aberto nesta rodada. As ocasiões abaixo dizem quando abrem.",
    others: "Outras ocasiões",
    othersHint: "{n} assuntos fechados, com o que faz cada um abrir",
    when_routine: "Abre quando você estiver no comando de um clube.",
    when_derby: "Abre antes de uma partida contra um rival histórico.",
    when_defeat: "Abre depois de uma derrota.",
    when_title: "Abre depois de um título.",
    when_signing: "Abre depois de contratar alguém ou subir um jovem da base.",
    when_unhappy: "Abre quando alguém do elenco reclamar.",
    when_crisis: "Abre com pressão a partir de 65%. Hoje está em {pressure}%.",
    when_continental: "Abre quando o clube chegar a uma final continental.",
    when_streak: "Abre com três vitórias seguidas. Hoje são {streak}.",
    when_sacking: "Abre com pressão a partir de 75%. Hoje está em {pressure}%.",
    when_renewal: "Abre com um contrato perto do fim ou recém-renovado.",
  },
  en: {
    chosen: "Chosen focus",
    advised: "Advised",
    why_descanso: "Advised: a light week. Average condition is {n}%, below 65%.",
    why_conversa: "Advised: a talk with the squad. Average morale is {n}%, below 60%.",
    why_imprensa: "Advised: a press conference. Pressure is {n}%, and it weighs from 70%.",
    "why_treino-tatico": "Advised: tactical training. Condition, morale and pressure are fine.",
    fromTo: "from {a} to {b}",
    pressureNote: "Before the match. Less pressure is better.",
    advance: "Play the round",
    numbers: "State of the club",
    history: "Full history",
    position: "Position",
    place: "#{n}",
    goal: "Target: #{n} or better",
    onTarget: "On target",
    offTarget: "Off target",
    trust: "Board confidence",
    trustHint: "Pressure: {n}%, lower is better",
    morale: "Squad morale",
    moraleHint: "Fitness: {n}%",
    good: "Good",
    warn: "Average",
    bad: "Low",
    last: "Last five",
    lastHint: "Wins, draws and losses",
    noMatch: "Play the first round",
    tabImage: "Image",
    noInterview: "No subject is open this round. The occasions below say when they open.",
    others: "Other occasions",
    othersHint: "{n} closed subjects, with what opens each one",
    when_routine: "Opens when you are in charge of a club.",
    when_derby: "Opens before a match against a historic rival.",
    when_defeat: "Opens after a defeat.",
    when_title: "Opens after a title.",
    when_signing: "Opens after you sign someone or bring up a youngster.",
    when_unhappy: "Opens when someone in the squad complains.",
    when_crisis: "Opens with pressure from 65%. It is {pressure}% now.",
    when_continental: "Opens when the club reaches a continental final.",
    when_streak: "Opens with three wins in a row. You have {streak} now.",
    when_sacking: "Opens with pressure from 75%. It is {pressure}% now.",
    when_renewal: "Opens with a contract close to its end, or just renewed.",
  },
  es: {
    chosen: "Enfoque elegido",
    advised: "Indicado",
    why_descanso: "Indicado: semana ligera. La condición media está en {n}%, por debajo del 65%.",
    why_conversa: "Indicado: charla con la plantilla. La moral media está en {n}%, bajo el 60%.",
    why_imprensa: "Indicado: rueda de prensa. La presión está en {n}%, y pesa desde el 70%.",
    "why_treino-tatico":
      "Indicado: entrenamiento táctico. Condición, moral y presión están en orden.",
    fromTo: "de {a} a {b}",
    pressureNote: "Antes del partido. Menos presión es mejor.",
    advance: "Avanzar jornada",
    numbers: "Cómo está el club",
    history: "Historial completo",
    position: "Posición",
    place: "{n}.º",
    goal: "Objetivo: {n}.º o mejor",
    onTarget: "En el objetivo",
    offTarget: "Fuera del objetivo",
    trust: "Confianza de la directiva",
    trustHint: "Presión: {n}%, menos es mejor",
    morale: "Moral de la plantilla",
    moraleHint: "Condición física: {n}%",
    good: "Buena",
    warn: "Media",
    bad: "Baja",
    last: "Últimos cinco",
    lastHint: "Victorias, empates y derrotas",
    noMatch: "Avanza la primera jornada",
    tabImage: "Imagen",
    noInterview:
      "Ningún tema abierto en esta jornada. Las ocasiones de abajo dicen cuándo se abren.",
    others: "Otras ocasiones",
    othersHint: "{n} temas cerrados, con lo que abre cada uno",
    when_routine: "Se abre cuando estés al mando de un club.",
    when_derby: "Se abre antes de un partido contra un rival histórico.",
    when_defeat: "Se abre después de una derrota.",
    when_title: "Se abre después de un título.",
    when_signing: "Se abre después de fichar a alguien o subir a un canterano.",
    when_unhappy: "Se abre cuando alguien de la plantilla se queja.",
    when_crisis: "Se abre con presión desde el 65%. Hoy está en {pressure}%.",
    when_continental: "Se abre cuando el club llega a una final continental.",
    when_streak: "Se abre con tres victorias seguidas. Hoy son {streak}.",
    when_sacking: "Se abre con presión desde el 75%. Hoy está en {pressure}%.",
    when_renewal: "Se abre con un contrato cerca del final o recién renovado.",
  },
};

export const coachWeekMessages = (lang: Lang) => featureMessages(lang, messages);
