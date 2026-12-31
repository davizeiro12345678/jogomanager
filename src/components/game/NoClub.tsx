import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/context";

/** A coach without a club has no team and no match; the offers are with the board. */
export function NoClub() {
  const { lang } = useT();
  const words = careerScreenMessages(lang);
  return (
    <div
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center py-6 text-center"
    >
      <h1 className="font-display text-2xl">{words.noClub}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{words.noClubHint}</p>
      <Button asChild className="mt-6">
        <Link to="/board">{words.seeOffers}</Link>
      </Button>
    </div>
  );
}
