import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, CircleAlert, Copy, Share2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { shareMessages } from "@/i18n/share-messages";
import {
  COPY_FIRST_DESTINATIONS,
  facebookDestination,
  SHARE_URL,
  shareDestinations,
} from "@/lib/share";

export function SharePage() {
  const { lang } = useT();
  const text = shareMessages(lang);
  const message = `${text.message}\n\n${SHARE_URL}`;
  const [whatsapp, reddit, ...others] = shareDestinations(SHARE_URL, text.message);
  const destinations = [whatsapp, reddit, facebookDestination(), ...others];
  const [copy, setCopy] = useState<"rest" | "done" | "failed">("rest");
  useEffect(() => {
    if (copy !== "done") return;
    const timer = window.setTimeout(() => setCopy("rest"), 4000);
    return () => window.clearTimeout(timer);
  }, [copy]);

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopy("done");
    } catch {
      setCopy("failed");
    }
  }

  async function share() {
    try {
      await navigator.share({
        title: "Pro Football Manager 3D",
        text: text.message,
        url: SHARE_URL,
      });
    } catch (error) {
      // Closing the device's own window is an answer, not a failure.
      if ((error as { name?: unknown } | null)?.name !== "AbortError") await copyMessage();
    }
  }

  return (
    <main
      className="mx-auto grid max-w-3xl gap-8 px-4 pt-4 pb-12"
      lang={featureMessageLanguage(lang)}
      dir="ltr"
    >
      <header className="grid gap-2">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {text.back}
        </Link>
        <h1 className="font-display text-3xl sm:text-4xl">{text.title}</h1>
        <p className="text-muted-foreground">{text.intro}</p>
      </header>

      <section
        aria-labelledby="share-ready"
        className="rounded-xl border border-border bg-card p-4 sm:p-6"
      >
        <h2 id="share-ready" className="font-display text-xl">
          {text.ready}
        </h2>
        <p className="mt-3 whitespace-pre-line break-words">{message}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button onClick={() => void share()}>
            <Share2 aria-hidden="true" />
            {text.share}
          </Button>
          <Button variant="outline" onClick={() => void copyMessage()}>
            {copy === "done" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {text.copy}
          </Button>
          <p role="status" className="flex min-h-11 items-center text-sm text-success">
            {copy === "done" ? text.copied : null}
          </p>
        </div>
        {copy === "failed" ? (
          <Alert variant="destructive" className="mt-4">
            <CircleAlert aria-hidden="true" />
            <AlertContent>{text.copyFailed}</AlertContent>
          </Alert>
        ) : null}
      </section>

      <section aria-labelledby="share-direct">
        <h2 id="share-direct" className="font-display text-xl">
          {text.direct}
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {destinations.map(({ id, href, label }) => (
            <li key={id}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "outline" })}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="share-copy">
        <h2 id="share-copy" className="font-display text-xl">
          {text.copyFirst}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{text.copyFirstHint}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {COPY_FIRST_DESTINATIONS.map(({ id, href, label }) => (
            <li key={id}>
              <Button
                variant="outline"
                onClick={async () => {
                  // Some in-app browsers refuse to copy; the network opens anyway.
                  await copyMessage();
                  window.open(href, "_blank", "noopener,noreferrer");
                }}
              >
                {label}
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
