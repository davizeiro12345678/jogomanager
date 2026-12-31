import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/jogador/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Carreira de jogador · Pro Football Manager 3D" },
      {
        name: "description",
        content: "Crie seu atleta, evolua da base ao auge e escreva sua história no futebol.",
      },
      { property: "og:title", content: "Carreira de jogador · Pro Football Manager 3D" },
      {
        property: "og:description",
        content: "Da base à aposentadoria: treinos, contratos, seleção e prêmios.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, follow" },
    ],
  }),
  // Preserve validated route search, but do not bundle its browser UI into SSR.
  component: import.meta.env.SSR
    ? () => null
    : lazyRouteComponent(() => import("@/pages/jogador.index"), "AthleteHub"),
});
