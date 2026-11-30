import { lazyPage } from "@/lib/lazy-page";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/carreiras")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Minhas carreiras · Pro Football Manager 3D" },
      {
        name: "description",
        content: "Retome suas carreiras de treinador e jogador neste aparelho.",
      },
      { name: "robots", content: "noindex, follow" },
    ],
  }),
  // Keep the browser's module graph out of the SSR Worker build.
  component: import.meta.env.SSR
    ? () => null
    : lazyPage(() => import("@/pages/carreiras"), "CareersHub"),
});
