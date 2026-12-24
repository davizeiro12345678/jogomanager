import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** What the editor pages show before any part of the editor arrives. */
const pt = {
  title: "Editor",
  intro:
    "Mude clubes, jogadores e competições, mesmo sem conta. Fica guardado neste aparelho e vale para a carreira aberta.",
  back: "Voltar ao painel",
  home: "Início",
  registerTitle: "Meus clubes e jogadores",
  registerIntro:
    "Troque o nome, as cores e o escudo de um clube ou cadastre jogadores seus. Vale para a carreira aberta neste aparelho; uma carreira nova começa sem essas mudanças.",
  allTools: "Abrir o editor completo",
  start: "Começar carreira",
  parts: "Partes do editor",
  part_players: "Jogadores",
  part_clubs: "Clubes",
  part_competitions: "Competições",
  part_files: "Cópia dos dados",
  loading: "Abrindo esta parte",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "Editor",
    intro:
      "Change clubs, players and competitions, even without an account. It stays on this device and applies to the open career.",
    back: "Back to the dashboard",
    home: "Home",
    registerTitle: "My clubs and players",
    registerIntro:
      "Change a club's name, colours and crest or add players of your own. It stays on this device and applies to the open career.",
    allTools: "Open the full editor",
    start: "Start a career",
    parts: "Parts of the editor",
    part_players: "Players",
    part_clubs: "Clubs",
    part_competitions: "Competitions",
    part_files: "Copy of the data",
    loading: "Opening this part",
  },
  es: {
    title: "Editor",
    intro:
      "Cambia clubes, jugadores y competiciones, incluso sin cuenta. Queda guardado en este dispositivo y vale para la carrera abierta.",
    back: "Volver al panel",
    home: "Inicio",
    registerTitle: "Mis clubes y jugadores",
    registerIntro:
      "Cambia el nombre, los colores y el escudo de un club o crea tus jugadores. Queda guardado en este dispositivo y vale para la carrera abierta.",
    allTools: "Abrir el editor completo",
    start: "Empezar una carrera",
    parts: "Partes del editor",
    part_players: "Jugadores",
    part_clubs: "Clubes",
    part_competitions: "Competiciones",
    part_files: "Copia de los datos",
    loading: "Abriendo esta parte",
  },
};

export type EditorPageText = Readonly<Record<keyof typeof pt, string>>;
export const editorPageMessages = (lang: Lang): EditorPageText => featureMessages(lang, messages);
