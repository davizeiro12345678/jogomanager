import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { CLUBS } from "@/game/data/leagues";
import type { CareerState } from "@/game/types";
import type { useCareer } from "@/hooks/useCareer";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { guestCareerMessages } from "@/i18n/guest-career-messages";
import { useT } from "@/i18n/provider";
import { loadCareer } from "@/lib/career.functions";
import { openCreatedClub } from "@/lib/created-club";
import { readGuestCareer } from "@/lib/guest-career";

/**
 * An account takes a new career of up to 400 KB in the database, which spaces the
 * text out. A longer one only enters as an imported copy.
 */
const LONG_CAREER_BYTES = 330_000;

/**
 * For who signed in after playing as a guest. The account never takes a guest's
 * career by itself: the person sees which one it is and asks for it. It enters
 * as any new career does, so the server decides, and the guest's copy stays.
 *
 * Shown only while the account is known to have no career.
 */
export function BringGuestCareer({
  create,
  retry,
}: Pick<ReturnType<typeof useCareer>, "create" | "retry">) {
  const { lang } = useT();
  const words = guestCareerMessages(lang);
  const [guest, setGuest] = useState<CareerState | null>(null);
  const [busy, setBusy] = useState(false);
  const pressed = useRef(false);

  useEffect(() => {
    let alive = true;
    void readGuestCareer().then((career) => {
      if (alive) setGuest(career);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!guest) return null;

  const bring = async () => {
    if (pressed.current) return;
    pressed.current = true;
    setBusy(true);
    let brought = false;
    let taken = false;
    try {
      // Another device may have started one since this page was read. Creating over
      // it would leave a conflict here that hides the account's own career.
      taken = Boolean(await loadCareer());
      // A club founded on this device goes with the career.
      if (!taken) brought = await create(await openCreatedClub(guest));
    } catch {
      // Said below, as any other refusal.
    }
    pressed.current = false;
    setBusy(false);
    if (brought) return;
    if (!taken) {
      const long = new Blob([JSON.stringify(guest)]).size > LONG_CAREER_BYTES;
      toast.error(long ? words.tooLong : words.failed);
    }
    // Opens what the account has, also when only the server's answer was lost.
    void retry();
  };
  const club =
    CLUBS[guest.clubId]?.name ??
    (guest.createdClub?.id === guest.clubId ? guest.createdClub.name : guest.clubId);

  return (
    <section
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      className="mt-6 w-full rounded-xl border border-primary/30 bg-primary/8 p-4 text-center text-sm"
    >
      <h2 className="text-lg font-bold">{words.title}</h2>
      <p className="mt-1 font-semibold">
        {fillMessage(words.where, { club, season: guest.season, round: guest.round })}
      </p>
      <p className="mt-1 text-muted-foreground">{words.hint}</p>
      <Button type="button" className="mt-4" disabled={busy} aria-busy={busy} onClick={bring}>
        {busy ? words.bringing : words.bring}
      </Button>
    </section>
  );
}
