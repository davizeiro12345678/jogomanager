import { lazyPage } from "@/lib/lazy-page";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/board")({
  ssr: false,
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, follow" },
      { title: "Sala da diretoria · Pro Football Manager 3D" },
      {
        name: "description",
        content:
          "Consulte as metas da diretoria, a confiança no treinador e as decisões que orientam o projeto esportivo do seu clube.",
      },
      {
        property: "og:title",
        content: "Sala da diretoria · Pro Football Manager 3D",
      },
      {
        property: "og:description",
        content:
          "Consulte as metas da diretoria, a confiança no treinador e as decisões que orientam o projeto esportivo do seu clube.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  // A browser-only screen must not enter the Cloudflare server module graph.
  component: import.meta.env.SSR
    ? () => null
    : lazyPage(() => import("@/pages/board"), "BoardPage"),
});
