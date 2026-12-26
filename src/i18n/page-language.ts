import { shouldPreloadArticleHeadingFont as isArticle } from "@/lib/public-content-routes";
import { featureMessageLanguage } from "./feature-messages";
import { RTL_LANGS } from "./locale-identifiers";
import type { RuntimeApprovedLang } from "./locale-runtime-manifest";

/**
 * Pages whose words live in `./pages`: whoever reads another language gets
 * English. The other articles exist only in Portuguese; a path joins this list
 * together with its translation.
 */
const WRITTEN_PAGES =
  /^\/(sobre|contato|criador|privacidade|termos|perguntas-frequentes|regras|glossario-do-futebol|analise-de-partida-de-futebol|modo-carreira-de-jogador|tabelas(\/.*)?)?$/;

/** The language a page is really written in, for `<html lang>` and `<html dir>`. */
export function pageLanguage(pathname: string, lang: RuntimeApprovedLang): RuntimeApprovedLang {
  const path = pathname.replace(/\/$/, "") || "/";
  if (!WRITTEN_PAGES.test(path)) return isArticle(path) ? "pt-BR" : lang;
  const words = featureMessageLanguage(lang);
  return words === "pt" ? lang : words;
}

export const languageDirection = (lang: RuntimeApprovedLang): "ltr" | "rtl" =>
  RTL_LANGS.has(lang) ? "rtl" : "ltr";
