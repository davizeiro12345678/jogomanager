import { definePage } from "../page-messages";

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

export type EditorPageText = Readonly<Record<keyof typeof pt, string>>;

export default definePage<EditorPageText>({
  id: "editor",
  pt,
  load: { en: () => import("./editor.en"), es: () => import("./editor.es") },
});
