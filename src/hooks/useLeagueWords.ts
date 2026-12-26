import { useT } from "@/i18n/context";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { usePageMessages } from "@/i18n/page-messages";
import { leagueMessages } from "@/i18n/pages/league";

/** The league page's words and the way its reader writes 2.50. */
export function useLeagueWords() {
  const language = featureMessageLanguage(useT().lang);
  const decimal = (value: number) =>
    value.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return { words: usePageMessages(leagueMessages), language, decimal };
}
