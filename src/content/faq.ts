/**
 * Perguntas frequentes públicas. A mesma lista alimenta a página visível e a
 * marcação FAQPage, para que o texto indexado seja idêntico ao exibido.
 */
import { formatPrice, PACK_BY_KEY } from "@/game/store-catalog";
import { fillMessage } from "@/i18n/feature-messages";
import guide from "@/i18n/pages/guide-perguntas-frequentes";
import { guideQuestions, type GuideQuestion, type GuideWords } from "@/i18n/guide-words";
import {
  COIN_EXCHANGE,
  PREMIUM_SCOUT_REPORT_SIZE,
  SEASON_PASS_WEEKLY_COINS,
} from "@/lib/wallet-rules";

export interface FaqGroup {
  id: string;
  title: string;
  intro: string;
  questions: GuideQuestion[];
}

type FaqWords = GuideWords<keyof typeof guide.pt>;

const GROUP_IDS = [
  "comecar",
  "carreira",
  "partida",
  "taticas",
  "mercado",
  "salvamento",
  "loja",
  "suporte",
] as const;

/** As perguntas nas palavras de um idioma, com os preços e as quantidades que valem hoje. */
export function faqGroups(words: FaqWords, locale: string): FaqGroup[] {
  const price = (key: string) => {
    const pack = PACK_BY_KEY[key];
    return pack ? formatPrice(pack.priceCents, pack.currency, locale) : words.catalogPrice;
  };
  const values = {
    youngsters: PREMIUM_SCOUT_REPORT_SIZE,
    report: COIN_EXCHANGE.scout_report,
    boost: COIN_EXCHANGE.training_boost,
    coins: SEASON_PASS_WEEKLY_COINS,
    vault: price("coins_large"),
    pass: price("season_pass"),
  };
  return GROUP_IDS.map((id) => ({
    id,
    title: words[`${id}.title`],
    intro: words[`${id}.intro`],
    questions: guideQuestions(words, id).map(({ q, a }) => ({ q, a: fillMessage(a, values) })),
  }));
}

export const FAQ_GROUPS = faqGroups(guide.pt, "pt-BR");

export const FAQ_COUNT = FAQ_GROUPS.reduce((total, group) => total + group.questions.length, 0);

/** Normaliza para busca sem acento e sem diferença de maiúsculas. */
export function normalizeFaqText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function searchFaq(query: string, groups = FAQ_GROUPS): FaqGroup[] {
  const terms = normalizeFaqText(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return groups;
  return groups
    .map((group) => ({
      ...group,
      questions: group.questions.filter((item) => {
        const haystack = normalizeFaqText(`${item.q} ${item.a}`);
        return terms.every((term) => haystack.includes(term));
      }),
    }))
    .filter((group) => group.questions.length > 0);
}

export function faqPageLd() {
  return {
    type: "application/ld+json",
    children: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ_GROUPS.flatMap((group) =>
        group.questions.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      ),
    }),
  };
}
