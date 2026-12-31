import { Download, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { consentMessages, type ConsentText } from "@/i18n/consent-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { readConsent, saveConsent, type ConsentState } from "@/lib/consent";
import { deleteDeviceData, exportLocalData } from "@/lib/local-data-controls";

import { FirebasePushControl } from "./FirebasePushControl";

/* Both parts live inside `.article`, which styles titles, paragraphs and lists. */

export function TrustBadges() {
  const { lang } = useT();
  const text = consentMessages(lang);
  return (
    <ul aria-label={text.trust} lang={featureMessageLanguage(lang)} dir="ltr">
      <li>{text.trustConnection}</li>
      <li>{text.trustOptional}</li>
      <li>{text.trustData}</li>
      <li>{text.trustPayment}</li>
    </ul>
  );
}

const ROW = "flex items-center justify-between gap-4 py-3";
/** Left for the page that opens after the deletion, which gives the answer. */
const REMOVED = "manager3d.device-data-removed";

export function ConsentCenter() {
  const { lang } = useT();
  const text = consentMessages(lang);
  // The server draws the whole panel, so nothing below it moves when the stored
  // choice arrives; until then the switches wait.
  const [stored, setStored] = useState<ConsentState | null>(null);
  const state = stored ?? { analytics: false, telemetry: false, decidedAt: null };
  const [message, setMessage] = useState<keyof ConsentText | null>(null);
  const [asking, setAsking] = useState(false);
  const [cookieManagerReady, setCookieManagerReady] = useState(false);
  useEffect(() => setStored(readConsent()), []);
  useEffect(() => {
    try {
      if (!window.sessionStorage.getItem(REMOVED)) return;
      window.sessionStorage.removeItem(REMOVED);
      setMessage("removed");
    } catch {
      /* no storage: nothing was left to read */
    }
  }, []);
  useEffect(() => {
    const checkReady = () => setCookieManagerReady(getCookieManager()?.APIReady === true);
    checkReady();
    document.addEventListener("zarazConsentAPIReady", checkReady);
    return () => document.removeEventListener("zarazConsentAPIReady", checkReady);
  }, []);

  const choose = (id: "analytics" | "telemetry", value: boolean) => {
    const next = saveConsent({
      analytics: state.analytics,
      telemetry: state.telemetry,
      [id]: value,
    });
    setStored(next);
    setMessage(next.decidedAt === null ? "saveFailed" : "saved");
  };

  const download = () => {
    const blob = new Blob([JSON.stringify(exportLocalData(), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "meus-dados-jogomanager.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const remove = async () => {
    const removed = await deleteDeviceData();
    setAsking(false);
    if (!removed) {
      setStored(readConsent());
      setMessage("removeFailed");
      return;
    }
    try {
      window.sessionStorage.setItem(REMOVED, "1");
    } catch {
      /* the data is gone all the same; only the answer is lost */
    }
    // The open page still has the career in memory and could store it again.
    window.location.reload();
  };

  return (
    <section aria-labelledby="consent-title" lang={featureMessageLanguage(lang)} dir="ltr">
      <h2 id="consent-title">{text.title}</h2>
      <ul className="list-none divide-y divide-border border-y border-border p-0">
        <li className={ROW}>
          <Choice title={text.essential} hint={text.essentialHint} />
          <span className="mt-0 shrink-0 text-sm font-semibold">{text.always}</span>
        </li>
        {(["telemetry", "analytics"] as const).map((id) => (
          <li key={id} className={ROW}>
            <label htmlFor={`consent-${id}`} className="min-w-0 flex-1 cursor-pointer">
              <Choice title={text[id]} hint={text[`${id}Hint`]} />
            </label>
            <Switch
              id={`consent-${id}`}
              className="mt-0"
              checked={state[id]}
              disabled={!stored}
              onCheckedChange={(value) => choose(id, value)}
            />
          </li>
        ))}
      </ul>
      <p className="article-note" role="status" aria-live="polite">
        {message
          ? text[message]
          : state.decidedAt
            ? fillMessage(text.lastChoice, {
                date: new Date(state.decidedAt).toLocaleString(featureMessageLanguage(lang)),
              })
            : text.noChoice}
      </p>
      <div className="article-actions">
        {cookieManagerReady && (
          <Button
            variant="outline"
            onClick={() => {
              const manager = getCookieManager();
              if (manager?.APIReady) manager.modal = true;
            }}
          >
            <ShieldCheck aria-hidden="true" /> {text.cookies}
          </Button>
        )}
        <Button variant="outline" onClick={download}>
          <Download aria-hidden="true" /> {text.download}
        </Button>
        <Button variant="outline" aria-expanded={asking} onClick={() => setAsking(!asking)}>
          <Trash2 aria-hidden="true" /> {text.remove}
        </Button>
      </div>
      {asking && (
        <div role="group" aria-label={text.remove}>
          <p>{text.removeAsk}</p>
          <div className="article-actions">
            <Button variant="destructive" onClick={() => void remove()}>
              {text.removeYes}
            </Button>
            <Button variant="outline" onClick={() => setAsking(false)}>
              {text.cancel}
            </Button>
          </div>
        </div>
      )}
      <FirebasePushControl text={text} />
    </section>
  );
}

function Choice({ title, hint }: { title: string; hint: string }) {
  return (
    <span className="block min-w-0">
      <span className="block font-semibold">{title}</span>
      <span className="block text-sm text-muted-foreground">{hint}</span>
    </span>
  );
}

/** Only opens the provider's existing dialog; the visitor chooses their consent. */
function getCookieManager() {
  return (
    window as Window & {
      zaraz?: { consent?: { APIReady?: boolean; modal: boolean } };
    }
  ).zaraz?.consent;
}
