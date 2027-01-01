import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { AthleteSlots } from "@/components/game/athlete/AthleteSlots";
import { Alert, AlertContent } from "@/components/ui/alert";
import { SkeletonRows } from "@/components/ui/content-state";
import { useAthleteSlots } from "@/hooks/useAthlete";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import { careersMessages } from "@/i18n/careers-messages";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { AthleteAway } from "@/features/sandbox/AthleteAway";
import { useSandboxSlot } from "@/hooks/useSandboxSlot";
import { useT } from "@/i18n/provider";
import "@/components/game/athlete.css";

export function AthleteHub() {
  return useSandboxSlot() ? <AthleteAway /> : <Athletes />;
}

function Athletes() {
  const owner = useAuthUserId() ?? null;
  const { lang } = useT();
  const text = careersMessages(lang);
  const { slots, error, remove, restore, signedIn } = useAthleteSlots();
  return (
    <main className="athlete-shell" lang={featureMessageLanguage(lang)} dir="ltr">
      <Link to="/carreiras" className="athlete-back">
        <ArrowLeft size={16} aria-hidden="true" />
        {text.title}
      </Link>
      <header className="athlete-head">
        <h1>{text.athletesTitle}</h1>
        <p>{text.athletesIntro}</p>
        {signedIn ? null : <p className="athlete-note">{text.sync_guest}</p>}
      </header>
      {error ? (
        <Alert variant="warning">
          <AlertContent>{text[`err_${error}`]}</AlertContent>
        </Alert>
      ) : null}
      {slots ? (
        <section aria-labelledby="athlete-slots">
          <h2 id="athlete-slots" className="sr-only">
            {text.athletes}
          </h2>
          <AthleteSlots
            slots={slots}
            text={text}
            manage={{ owner, restore, remove: (slot) => void remove(slot) }}
          />
        </section>
      ) : (
        <SkeletonRows label={text.loading} rows={3} />
      )}
      <p className="athlete-aside">
        {text.coachInstead}{" "}
        <Link to="/new" className="athlete-back">
          {text.coachInsteadLink}
        </Link>
      </p>
    </main>
  );
}
