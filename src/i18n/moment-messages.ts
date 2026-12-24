import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  goal: "Gol!",
  goalDetail: "{name}, {minute}'",
  win: "Vitória!",
  winDetail: "{gf} x {ga} contra {name}",
  signing: "Contratado!",
  signingDetail: "{name} é o novo reforço",
  promotion: "Subiu!",
  promotionDetail: "Próxima temporada: {name}",
  title: "Campeão!",
  titleDetail: "{name}, temporada {season}",
  titleRiseDetail: "{name}, temporada {season}. Próxima temporada: {league}",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    goal: "Goal!",
    goalDetail: "{name}, {minute}'",
    win: "Victory!",
    winDetail: "{gf}–{ga} against {name}",
    signing: "Signed!",
    signingDetail: "{name} joins the squad",
    promotion: "Promoted!",
    promotionDetail: "Next season: {name}",
    title: "Champions!",
    titleDetail: "{name}, season {season}",
    titleRiseDetail: "{name}, season {season}. Next season: {league}",
  },
  es: {
    goal: "¡Gol!",
    goalDetail: "{name}, {minute}'",
    win: "¡Victoria!",
    winDetail: "{gf}-{ga} contra {name}",
    signing: "¡Fichado!",
    signingDetail: "{name} es el nuevo refuerzo",
    promotion: "¡Ascenso!",
    promotionDetail: "Próxima temporada: {name}",
    title: "¡Campeones!",
    titleDetail: "{name}, temporada {season}",
    titleRiseDetail: "{name}, temporada {season}. Próxima temporada: {league}",
  },
};

export const momentMessages = (lang: Lang) => featureMessages(lang, messages);
