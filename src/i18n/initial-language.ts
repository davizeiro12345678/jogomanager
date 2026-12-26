import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

import { requestLanguage } from "./language-choice";
import type { RuntimeApprovedLang } from "./locale-runtime-manifest";

/**
 * The language of the first render. The server reads it from the request and
 * writes it on `<html>`; the browser starts from there, so both draw the same page.
 */
export const initialLanguage = createIsomorphicFn()
  .server((): RuntimeApprovedLang => requestLanguage(getRequest().headers))
  .client(() => (document.documentElement.dataset["uiLang"] ?? "pt-BR") as RuntimeApprovedLang);
