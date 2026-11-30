import { lazyPage } from "@/lib/lazy-page";
import { loadGamePageHead } from "@/lib/load-game-page-head";

/**
 * /visual — Ajustes visuais do jogo.
 *
 * Tudo aqui é salvo no navegador (localStorage) e lido pelo estádio 3D e pela
 * "cara" da partida: texturas, densidade da grama, detalhe dos jogadores,
 * torcida, clima, horário, corte do gramado (geral e por clube) e efeitos.
 */

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/visual")({
  ssr: false,
  head: () => loadGamePageHead("/visual"),
  // A browser-only screen must not enter the Cloudflare server module graph.
  component: import.meta.env.SSR
    ? () => null
    : lazyPage(() => import("@/pages/visual"), "VisualPage"),
});
