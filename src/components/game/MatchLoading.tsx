import { useEffect, useState } from "react";
import { useT } from "@/i18n/context";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import {
  CAREER_LOADING_TIPS,
  MATCH_LOADING_TIPS,
  matchLoadingMessages,
} from "@/i18n/match-loading-messages";

const TIP_EVERY_MS = 4500;
/** After this long the download is likely on a slow connection. */
const SLOW_AFTER_MS = 8000;

export function MatchRendererStatus({ phase }: { phase: "starting3D" | "failed3D" }) {
  const { lang } = useT();
  return (
    <span lang={featureMessageLanguage(lang)} dir="ltr">
      {matchLoadingMessages(lang)[phase]}
    </span>
  );
}

/** Reserves the match viewport while optional 3D code loads. */
export function MatchLoading({
  phase = "download",
  career = false,
}: {
  phase?: "download" | "renderer";
  /** Only a career match has the team talk and the substitutions of the extra tips. */
  career?: boolean;
}) {
  const { lang } = useT();
  const tips = career ? CAREER_LOADING_TIPS : MATCH_LOADING_TIPS;
  const messages = matchLoadingMessages(lang);
  const [tip, setTip] = useState(0);
  const [slow, setSlow] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const rotate = window.setInterval(() => setTip((n) => n + 1), TIP_EVERY_MS);
    const slowTimer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    const sync = () => setOffline(navigator.onLine === false);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.clearInterval(rotate);
      window.clearTimeout(slowTimer);
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      className={phase === "renderer" ? "match-loading match-loading-overlay" : "match-loading"}
    >
      <div className="match-loading-panel">
        <span
          aria-hidden
          className="h-9 w-9 animate-spin rounded-full border-2 border-border border-t-primary motion-reduce:animate-none"
        />
        <p className="font-display text-xl">
          {phase === "renderer" ? messages.starting3D : messages.title}
        </p>
        {phase === "download" && (
          <p className="max-w-sm text-sm text-muted-foreground">
            {offline ? messages.offline : slow ? messages.slow : messages.downloading}
          </p>
        )}
        <p className="mt-2 max-w-sm text-xs text-muted-foreground" aria-live="off">
          <span className="font-semibold text-primary">{messages.tip} </span>
          {messages[tips[tip % tips.length]!]}
        </p>
      </div>
    </div>
  );
}
