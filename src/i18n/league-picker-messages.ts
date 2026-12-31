import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  country: "País",
  level: "{n}ª divisão",
  others: "Outras ligas",
  only: "Ligas",
  women: "Ligas femininas",
};
const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    country: "Country",
    level: "Level {n}",
    others: "Other leagues",
    only: "Leagues",
    women: "Women's leagues",
  },
  es: {
    country: "País",
    level: "{n}.ª división",
    others: "Otras ligas",
    only: "Ligas",
    women: "Ligas femeninas",
  },
};

export const leaguePickerMessages = (lang: Lang) => featureMessages(lang, messages);
