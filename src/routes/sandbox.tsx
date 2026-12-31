import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";

export const Route = createFileRoute("/sandbox")({
  ssr: false,
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, follow" },
      { title: "Jogo livre · Pro Football Manager 3D" },
      {
        name: "description",
        content:
          "Comece em qualquer clube e mude dinheiro, elenco, ligas e dificuldade, sem mexer na sua carreira.",
      },
    ],
  }),
  // Keep the browser's module graph out of the SSR Worker build.
  component: import.meta.env.SSR
    ? () => null
    : lazyRouteComponent(() => import("@/pages/sandbox"), "SandboxPage"),
});
