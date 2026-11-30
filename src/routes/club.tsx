import { lazyPage } from "@/lib/lazy-page";
import { loadGamePageHead } from "@/lib/load-game-page-head";

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/club")({
  ssr: false,
  head: () => loadGamePageHead("/club"),
  // A browser-only screen must not enter the Cloudflare server module graph.
  component: import.meta.env.SSR ? () => null : lazyPage(() => import("@/pages/club"), "ClubHub"),
});
