import { createFileRoute } from "@tanstack/react-router";

import { localizedHead } from "@/lib/localized-head";
import { articleLd, breadcrumbLd, canonical, seoMeta } from "@/lib/seo";
import { GlossaryPage } from "@/pages/glossario-do-futebol";
import { GLOSSARIO_DO_FUTEBOL_PATH as PATH } from "@/lib/public-route-paths";

const TITLE = "Glossário do futebol e dos jogos de manager | JogoManager";

const DESC =
  "De bloco baixo a falso 9 e fair play financeiro: cada termo de tática e gestão explicado em uma linha, e o que cada grupo muda nas suas decisões no jogo.";

export const Route = createFileRoute("/glossario-do-futebol")({
  head: () =>
    localizedHead(PATH, {
      meta: seoMeta({ title: TITLE, description: DESC, path: PATH, type: "article" }),
      links: canonical(PATH),
      scripts: [
        articleLd({ headline: "Glossário do futebol", description: DESC, path: PATH }),
        breadcrumbLd([
          { name: "Início", path: "/" },
          { name: "Glossário", path: PATH },
        ]),
      ],
    }),
  component: GlossaryPage,
});
