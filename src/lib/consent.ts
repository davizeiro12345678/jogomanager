/**
 * Consentimento do usuário (fica só neste navegador). Dados essenciais são
 * sempre ativos; analytics e telemetria técnica são opcionais e revogáveis.
 */
export interface ConsentState {
  analytics: boolean;
  telemetry: boolean;
  decidedAt: string | null;
}

const KEY = "pfm-consent-v1";
const DEFAULT: ConsentState = { analytics: false, telemetry: false, decidedAt: null };
// A failed write must not revive an older opt-in in the current document.
let storageWriteFailed = false;

// Only visibility is bootstrapped. This never writes a decision or enables an
// optional SDK. A separate style node avoids mutating React's hydrated markup;
// the trusted head script carries its CSP nonce onto the generated style.
// HeadContent replays scripts after hydration, when this parser-only rule must
// stay removed so a later reset/remount can show the question normally.
// Keep the script literal and the storage key in sync with readConsent.
export const CONSENT_VISIBILITY_SCRIPT = `(function(){if(document.readyState!=="loading")return;try{var c=JSON.parse(localStorage.getItem("pfm-consent-v1")||"null");if(c&&typeof c.decidedAt==="string"&&Number.isFinite(Date.parse(c.decidedAt))){var s=document.createElement("style");s.id="pfm-consent-bootstrap";s.nonce=document.currentScript?.nonce||"";s.textContent="[data-pfm-consent-banner]{display:none!important}";document.head.appendChild(s)}}catch{}})();`;

export function readConsent(): ConsentState {
  if (typeof window === "undefined" || storageWriteFailed) return DEFAULT;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const v = JSON.parse(raw) as Partial<ConsentState>;
    if (!v || typeof v.decidedAt !== "string" || !Number.isFinite(Date.parse(v.decidedAt)))
      return DEFAULT;
    return {
      analytics: v.analytics === true,
      telemetry: v.telemetry === true,
      decidedAt: v.decidedAt,
    };
  } catch {
    return DEFAULT;
  }
}

export function saveConsent(next: Omit<ConsentState, "decidedAt">): ConsentState {
  const state = { ...next, decidedAt: new Date().toISOString() };
  let effective: ConsentState = state;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
    storageWriteFailed = false;
  } catch {
    storageWriteFailed = true;
    effective = { ...DEFAULT };
    // Quota errors may still permit deletion. Never retain optional permission
    // merely because a previous opt-in could not be overwritten.
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      // Storage may be fully disabled; the current document remains fail-closed.
    }
  }
  window.dispatchEvent(new CustomEvent("consent-changed", { detail: effective }));
  return effective;
}
