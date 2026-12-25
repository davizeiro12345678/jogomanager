import type { OnboardingStepId } from "@/game/onboarding";
import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

type Key =
  | "title"
  | "done"
  | "hide"
  | "progress"
  | "next"
  | "ready"
  | "pending"
  | "short"
  | `${"title" | "hint" | "go"}_${OnboardingStepId}`;

/** The guide from the chosen club to the first match. */
const messages: FeatureMessages<Key> = {
  pt: {
    title: "Do clube escolhido à primeira partida",
    done: "Passos concluídos: {n} de {total}.",
    hide: "Ocultar o guia: já conheço o jogo",
    progress: "Progresso dos primeiros passos",
    next: "Próximo passo",
    ready: "(concluído)",
    pending: "(pendente)",
    short: "Só {n} dos titulares podem jogar. Troque lesionados ou suspensos no elenco.",
    title_club: "Escolher o clube",
    hint_club: "Seu clube e sua meta da diretoria já estão definidos.",
    go_club: "Ver clube",
    title_squad: "Conhecer o elenco",
    hint_squad: "Veja quem são seus melhores jogadores, a forma e quem está lesionado.",
    go_squad: "Abrir elenco",
    title_lineup: "Definir os 11 titulares",
    hint_lineup: "Seus 11 titulares estão prontos para jogar.",
    go_lineup: "Ajustar titulares",
    title_tactics: "Escolher a tática",
    hint_tactics: "Formação, mentalidade e pressão: o jeito do seu time jogar.",
    go_tactics: "Abrir táticas",
    title_prematch: "Preparar o primeiro jogo",
    hint_prematch: "Veja o adversário, a forma recente e confirme a escalação.",
    go_prematch: "Ir ao pré-jogo",
    title_match: "Jogar a primeira partida",
    hint_match: "Entre em campo e acompanhe o jogo em 3D.",
    go_match: "Entrar em campo",
  },
  en: {
    title: "From your new club to the first match",
    done: "Steps done: {n} of {total}.",
    hide: "Hide the guide: I know the game",
    progress: "First steps progress",
    next: "Next step",
    ready: "(done)",
    pending: "(to do)",
    short: "Only {n} of the starters can play. Replace injured or suspended players in the squad.",
    title_club: "Choose the club",
    hint_club: "Your club and the board's goal are already set.",
    go_club: "See club",
    title_squad: "Meet the squad",
    hint_squad: "See your best players, their form and who is injured.",
    go_squad: "Open squad",
    title_lineup: "Set the 11 starters",
    hint_lineup: "Your 11 starters are ready to play.",
    go_lineup: "Change starters",
    title_tactics: "Choose the tactics",
    hint_tactics: "Formation, mentality and pressing: how your team plays.",
    go_tactics: "Open tactics",
    title_prematch: "Prepare the first match",
    hint_prematch: "See the opponent, recent form and confirm the lineup.",
    go_prematch: "Go to pre-match",
    title_match: "Play the first match",
    hint_match: "Step onto the pitch and follow the match in 3D.",
    go_match: "Start the match",
  },
  es: {
    title: "Del club elegido al primer partido",
    done: "Pasos completados: {n} de {total}.",
    hide: "Ocultar la guía: ya conozco el juego",
    progress: "Progreso de los primeros pasos",
    next: "Próximo paso",
    ready: "(completado)",
    pending: "(pendiente)",
    short:
      "Solo {n} de los titulares pueden jugar. Cambia a los lesionados o suspendidos en la plantilla.",
    title_club: "Elegir el club",
    hint_club: "Tu club y la meta de la directiva ya están definidos.",
    go_club: "Ver club",
    title_squad: "Conocer la plantilla",
    hint_squad: "Mira a tus mejores jugadores, su forma y quién está lesionado.",
    go_squad: "Abrir plantilla",
    title_lineup: "Definir los 11 titulares",
    hint_lineup: "Tus 11 titulares están listos para jugar.",
    go_lineup: "Ajustar titulares",
    title_tactics: "Elegir la táctica",
    hint_tactics: "Formación, mentalidad y presión: la forma de jugar de tu equipo.",
    go_tactics: "Abrir tácticas",
    title_prematch: "Preparar el primer partido",
    hint_prematch: "Mira al rival, la forma reciente y confirma la alineación.",
    go_prematch: "Ir a la previa",
    title_match: "Jugar el primer partido",
    hint_match: "Sal al campo y sigue el partido en 3D.",
    go_match: "Salir al campo",
  },
};

export const firstStepsMessages = (lang: Lang) => featureMessages(lang, messages);
