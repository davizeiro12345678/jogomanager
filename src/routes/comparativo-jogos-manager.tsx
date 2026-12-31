import { createFileRoute } from "@tanstack/react-router";

import { localizedHead } from "@/lib/localized-head";
import { articleLd, breadcrumbLd, canonical, seoMeta } from "@/lib/seo";
import { ComparePage } from "@/pages/comparativo-jogos-manager";
import { COMPARATIVO_JOGOS_MANAGER_PATH as PATH } from "@/lib/public-route-paths";

const TITLE = "Como escolher um jogo de manager de futebol | JogoManager";

const DESC =
  "Seis critérios para escolher um manager de futebol: gestão, carreira, partida em 3D, modos de jogo, salvamento e preço, e onde o nosso ainda fica atrás.";

export const Route = createFileRoute("/comparativo-jogos-manager")({
  head: () =>
    localizedHead(PATH, {
      meta: seoMeta({ title: TITLE, description: DESC, path: PATH, type: "article", keywords: [] }),
      links: canonical(PATH),
      scripts: [
        articleLd({
          headline: "Como escolher um jogo de manager de futebol",
          description: DESC,
          path: PATH,
        }),
        breadcrumbLd([
          { name: "Início", path: "/" },
          { name: "Como escolher um jogo de manager", path: PATH },
        ]),
      ],
    }),
  component: ComparePage,
});
