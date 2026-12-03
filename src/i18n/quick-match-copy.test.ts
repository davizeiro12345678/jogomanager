import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { MatchLoading } from "@/components/game/MatchLoading";
import { I18nContext } from "./context";
import { MATCH_LOADING_TIPS, matchLoadingMessages } from "./match-loading-messages";
import { quickMatchEventCopy } from "./quick-match-events";
import { translateBootstrap } from "./bootstrap-messages";

it.each(["pt-BR", "en", "es"] as const)("renders the loading state in %s", (lang) => {
  const markup = renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, t: (key) => translateBootstrap(lang, key), dir: "ltr", setLang: () => {} } },
      createElement(MatchLoading),
    ),
  );
  const copy = matchLoadingMessages(lang);
  expect(markup).toContain(copy.title);
  expect(markup).toContain(copy.downloading);
  expect(markup).toContain(copy[MATCH_LOADING_TIPS[0]]);
});

it("uses existing event translations and covers events outside the narration phrasebook", () => {
  expect(quickMatchEventCopy("en", "kickoff").label).toBe("Kickoff");
  expect(quickMatchEventCopy("en", "yellow").label).toBe("Yellow card");
  expect(quickMatchEventCopy("en", "red").label).toBe("Red card");
  expect(quickMatchEventCopy("en", "shootout").label).toBe("Penalty shootout");
  expect(quickMatchEventCopy("es", "offside").label).toBe("Fuera de juego");
  expect(quickMatchEventCopy("de", "goal")).toEqual({ lang: "de", label: "Tor" });
  expect(quickMatchEventCopy("de", "offside")).toEqual({ lang: "en", label: "Offside" });
});
