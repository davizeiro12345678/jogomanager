import { Link } from "@tanstack/react-router";
import { ArrowRight, Download, Plus, Trash2 } from "lucide-react";
import { useRef } from "react";

import { AskFirst } from "@/components/game/AskFirst";
import { Crest } from "@/components/game/Crest";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { summarizeAthleteCareer } from "@/game/career-hub";
import type { PlayerCareerState } from "@/game/player-career/types";
import { athleteMessages } from "@/i18n/athlete-messages";
import type { CareersText } from "@/i18n/careers-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { downloadAthlete } from "@/lib/player-career-export";
import {
  ATHLETE_SLOTS,
  readAthleteBackup,
  readAthleteConflictBackup,
} from "@/lib/player-career-store";

type Slot = (typeof ATHLETE_SLOTS)[number];

/** The three athlete slots. `manage` adds copies, recovery and deletion. */
export function AthleteSlots({
  slots,
  text,
  manage,
}: {
  slots: (PlayerCareerState | null)[];
  text: CareersText;
  manage?: { owner: string | null; remove: (slot: Slot) => void; restore: (slot: Slot) => void };
}) {
  return (
    <ul className="athlete-slots">
      {ATHLETE_SLOTS.map((slot) => (
        <AthleteSlot
          key={slot}
          slot={slot}
          state={slots[slot - 1] ?? null}
          text={text}
          manage={manage}
        />
      ))}
    </ul>
  );
}

function AthleteSlot({
  slot,
  state,
  text,
  manage,
}: {
  slot: Slot;
  state: PlayerCareerState | null;
  text: CareersText;
  manage: Parameters<typeof AthleteSlots>[0]["manage"];
}) {
  const { lang } = useT();
  const words = athleteMessages(lang);
  const card = useRef<HTMLLIElement>(null);
  const athlete = summarizeAthleteCareer(state);
  const conflict = manage ? readAthleteConflictBackup(slot, manage.owner) : null;
  const backup = manage && !state ? readAthleteBackup(slot, manage.owner) : null;
  const name = athlete?.athleteName ?? "";
  return (
    <li
      ref={card}
      tabIndex={-1}
      className="athlete-slot"
      data-empty={!athlete || undefined}
      style={{ ["--club" as string]: athlete?.club?.primary }}
    >
      <p className="athlete-note">{fillMessage(text.slot, { n: slot })}</p>
      {state && athlete ? (
        <>
          <div className="athlete-slot-head">
            {athlete.club ? <Crest club={athlete.club} size={48} /> : null}
            <div>
              <h3>{name}</h3>
              <p>{athlete.retired ? text.retired : (athlete.club?.name ?? words.noClub)}</p>
            </div>
            <b>
              <span aria-hidden="true">{athlete.rating}</span>
              <span className="sr-only">{fillMessage(text.overall, { n: athlete.rating })}</span>
            </b>
          </div>
          <p className="athlete-note">
            {words[`pos_${athlete.position}`]} · {fillMessage(words.years, { n: athlete.age })}
            <br />
            {fillMessage(words.season, { season: athlete.season, week: athlete.week })}
          </p>
          <Link to="/jogador/painel" search={{ slot }} className={buttonVariants()}>
            {athlete.retired ? text.legacy : text.continue}
            <ArrowRight aria-hidden="true" />
          </Link>
        </>
      ) : (
        <>
          <h3>{text.slotEmpty}</h3>
          <Link
            to="/jogador/novo"
            search={{ slot }}
            className={buttonVariants({ variant: "outline" })}
          >
            <Plus aria-hidden="true" />
            {text.create}
          </Link>
        </>
      )}
      {conflict ? (
        <Button variant="ghost" onClick={() => downloadAthlete(conflict, "backup-conflito-nuvem")}>
          <Download aria-hidden="true" />
          {text.downloadConflict}
        </Button>
      ) : null}
      {manage && backup ? (
        <div className="athlete-row">
          <Button variant="ghost" onClick={() => manage.restore(slot)}>
            {text.restore}
          </Button>
          <Button variant="ghost" onClick={() => downloadAthlete(backup)}>
            <Download aria-hidden="true" />
            {text.downloadBackup}
          </Button>
        </div>
      ) : null}
      {manage && state ? (
        <div className="athlete-row">
          <Button variant="ghost" onClick={() => downloadAthlete(state)}>
            <Download aria-hidden="true" />
            {text.export}
          </Button>
          <AskFirst
            icon={<Trash2 aria-hidden="true" />}
            label={text.remove}
            question={fillMessage(text.removeAsk, { name })}
            yes={text.removeYes}
            no={text.cancel}
            onYes={() => {
              // The buttons leave with the athlete; the slot keeps the keyboard.
              card.current?.focus();
              manage.remove(slot);
            }}
          />
        </div>
      ) : null}
    </li>
  );
}
