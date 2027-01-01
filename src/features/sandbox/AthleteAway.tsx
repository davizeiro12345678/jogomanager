import { FlaskConical } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/content-state";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { openSlot } from "@/lib/career-slot";
import { bandMessages } from "./band-messages";

/** The athletes belong to the normal game: in free play nothing done to them would be kept. */
export function AthleteAway() {
  const { lang } = useT();
  const text = bandMessages(lang);
  return (
    <main className="athlete-shell" lang={featureMessageLanguage(lang)} dir="ltr">
      <h1 className="sr-only">{text.badge}</h1>
      <EmptyState
        icon={<FlaskConical size={24} aria-hidden="true" />}
        title={text.athletes}
        hint={text.athletesHint}
        action={
          <Button type="button" onClick={() => openSlot("normal", "/jogador")}>
            {text.athletesOpen}
          </Button>
        }
      />
    </main>
  );
}
