/** Where the reader's own choice is kept on the device. */
export const LANGUAGE_KEY = "pfm3d.lang";

/**
 * Runs in the head, before the first paint. The server cannot see a language
 * chosen by hand, so when it differs from the page that came the content waits
 * for the right words instead of showing the wrong ones (`[data-language-wait]`
 * in the design system). It never waits longer than four seconds, even when no
 * other script arrives.
 */
export const LANGUAGE_WAIT_SCRIPT = `(function(){if(document.readyState!=="loading")return;try{var d=document.documentElement.dataset,s=localStorage.getItem("${LANGUAGE_KEY}");if(s&&s!==(d.uiLang||"pt-BR")){d.languageWait="";setTimeout(function(){delete d.languageWait},4000)}}catch{}})();`;

export function showWaitingPage() {
  delete document.documentElement.dataset["languageWait"];
}
