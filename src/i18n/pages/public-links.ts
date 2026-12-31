import { definePage } from "../page-messages";

const pt = {
  label: "Leituras relacionadas",
  title: "Continue por aqui",
  /** One name for each public page. */
  pages: {
    "/jogo-de-manager-de-futebol": "Jogo de manager de futebol grátis",
    "/mercado-de-transferencias": "Mercado de transferências",
    "/tabelas": "Tabelas das ligas reais",
    "/guias": "Guias",
    "/dicas-de-gestao": "Temporada e finanças",
    "/melhores-formacoes": "Melhores formações",
    "/planejamento-de-elenco": "Planejamento de elenco",
    "/analise-de-partida-de-futebol": "Como analisar uma partida",
    "/modo-carreira-de-jogador": "Carreira de jogador",
    "/guia-de-scouting": "Guia de scouting",
    "/regras": "Regras do futebol",
    "/glossario-do-futebol": "Glossário do futebol",
    "/jogar-offline": "Como jogar offline",
    "/comparativo-jogos-manager": "Como avaliar um manager",
    "/perguntas-frequentes": "Perguntas frequentes",
    "/produtos": "Pacotes e passe de temporada",
    "/sobre": "Sobre o jogo",
    "/criador": "Sobre o criador",
    "/contato": "Contato e suporte",
    "/compartilhar": "Compartilhar o jogo",
    "/privacidade": "Política de privacidade",
    "/termos": "Termos de uso",
  },
};

export type PublicLinksWords = typeof pt;
export type PublicPagePath = keyof PublicLinksWords["pages"];
export const publicLinksMessages = definePage<PublicLinksWords>({
  id: "public-links",
  pt,
  load: { en: () => import("./public-links.en"), es: () => import("./public-links.es") },
});
