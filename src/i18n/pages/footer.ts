import { SHARE_MESSAGE } from "@/lib/share";
import { definePage } from "../page-messages";

const pt = {
  writers: "Quem escreve",
  credit:
    "Jogo e textos criados por <b>{name}</b>. Revisado em <time>23 de outubro de 2026</time>.",
  creator: "Conheça o criador",
  channel: "Canal no YouTube: {channel}",
  about: "Sobre o jogo",
  discord: "Comunidade no Discord",
  contact: "Contato e suporte",
  privacy: "Política de privacidade",
  terms: "Termos de uso",
  sources: "Fontes consultadas",
  sourceNames: [
    "IFAB — Regras do Jogo",
    "CBF — tabela do Brasileirão",
    "TheSportsDB — escudos e elencos",
    "football-data.org — tabelas e calendários",
  ],
  share: "Compartilhar",
  shareOn: "Compartilhar no {network}",
  shareMore: "Outras formas",
  /** What goes ready inside the message of the chosen network. */
  shareText: SHARE_MESSAGE,
  free: "Jogo gratuito, sem anúncios e sem obrigação de compra. Compras opcionais são processadas pela Stripe.",
  names:
    "© {year} Pro Football Manager 3D. Nomes de clubes e jogadores reais são citados apenas como referência esportiva pública.",
};

export type FooterWords = typeof pt;
export const footerMessages = definePage<FooterWords>({
  id: "footer",
  pt,
  load: { en: () => import("./footer.en"), es: () => import("./footer.es") },
});
