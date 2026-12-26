import { Link } from "@tanstack/react-router";

import { usePageMessages } from "@/i18n/page-messages";
import { publicLinksMessages, type PublicPagePath } from "@/i18n/pages/public-links";

// Offer useful next steps instead of repeating every public URL on every article.
const RELATED_PAGES: Partial<Record<string, readonly PublicPagePath[]>> = {
  "/melhores-formacoes": [
    "/guias",
    "/planejamento-de-elenco",
    "/analise-de-partida-de-futebol",
    "/glossario-do-futebol",
  ],
  "/guias": [
    "/melhores-formacoes",
    "/planejamento-de-elenco",
    "/analise-de-partida-de-futebol",
    "/modo-carreira-de-jogador",
    "/jogar-offline",
    "/tabelas",
  ],
  "/planejamento-de-elenco": ["/guias", "/melhores-formacoes", "/mercado-de-transferencias"],
  "/analise-de-partida-de-futebol": ["/guias", "/melhores-formacoes", "/planejamento-de-elenco"],
  "/modo-carreira-de-jogador": ["/guias", "/jogar-offline", "/comparativo-jogos-manager"],
  "/tabelas": ["/analise-de-partida-de-futebol", "/regras"],
  "/regras": ["/glossario-do-futebol", "/melhores-formacoes"],
  "/glossario-do-futebol": ["/regras", "/melhores-formacoes"],
  "/jogar-offline": ["/perguntas-frequentes", "/contato"],
  "/comparativo-jogos-manager": ["/sobre", "/jogar-offline", "/produtos"],
};

function relatedPublicPages(path?: string) {
  const destinations = RELATED_PAGES[path ?? ""] ?? ["/sobre", "/perguntas-frequentes", "/contato"];
  // Every page appears in the same order, the one of the catalogue.
  return (Object.keys(publicLinksMessages.pt.pages) as PublicPagePath[]).filter(
    (page) => page !== path && (page === "/guias" || destinations.includes(page)),
  );
}

export function PublicLinks({ exclude }: { exclude?: string }) {
  const words = usePageMessages(publicLinksMessages);
  return (
    <nav aria-label={words.label} className="border-t border-border pt-8">
      <h2 className="font-display text-2xl leading-tight">{words.title}</h2>
      <ul className="mt-2 grid gap-x-6 sm:grid-cols-2">
        {relatedPublicPages(exclude).map((page) => (
          <li key={page}>
            <Link
              to={page}
              className="flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline"
            >
              {words.pages[page]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
