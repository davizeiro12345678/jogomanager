import { ChevronDown } from "lucide-react";
import { useEffect, useState, type ComponentProps } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";

import { playerForDisplay } from "@/game/player-development";

import { useAnnouncedUpdate } from "@/components/game/career-change";
import { GameShell } from "@/components/game/GameShell";

import { LedgerEntry } from "@/components/game/LedgerEntry";
import { NoClub } from "@/components/game/NoClub";
import { NoCareer } from "@/components/game/screen-kit";
import { DressingRoom } from "@/components/game/squad/DressingRoom";
import { LineupEditor } from "@/components/game/squad/LineupEditor";
import { openTalk } from "@/components/game/squad/room-talk";
import { PlayerList } from "@/components/game/squad/PlayerList";
import { SquadFirst } from "@/components/game/squad/SquadFirst";

import { toneFor } from "@/components/ui/hud-tone";
import { NearViewport } from "@/components/ui/near-viewport";

import { squadAvailability } from "@/game/career-desk";
import { formatWage, wageBill } from "@/game/economy";

import { useCareer } from "@/hooks/useCareer";
import { usePaidCareerChanges } from "@/hooks/usePaidCareerChanges";

import type { Player } from "@/game/types";
import { detectUnhappy } from "@/game/unhappy";

import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { panelMessages } from "@/i18n/panel-messages";
import { useT } from "@/i18n/provider";
import { squadFirstMessages } from "@/i18n/squad-first-messages";
import { squadMessages } from "@/i18n/squad-messages";
import { useMarkOnboardingVisit } from "@/lib/onboarding-progress";
import { InjuryRecoveryCard } from "@/components/game/services/InjuryRecoveryCard";
import { CareerUpgradesCard } from "@/components/game/services/CareerUpgradesCard";
import "@/components/game/career-file.css";
import "@/components/game/squad/squad-page.css";

// The sheet draws the player in 3D. It is fetched right after the page opens,
// so the list does not wait for it and a first tap works without a connection.
const loadPlayerSheet = () => import("@/components/game/PlayerSheet");
const loadSquadMap = () => import("@/components/game/dashboard/SquadMapCard");
type Sheet = Awaited<ReturnType<typeof loadPlayerSheet>>["PlayerSheet"];

/** A failed download closes the sheet with a word; the page stays usable. */
function PlayerSheetWindow(props: ComponentProps<Sheet>) {
  const { lang } = useT();
  const { onClose } = props;
  const [Sheet, setSheet] = useState<Sheet | null>(null);
  useEffect(() => {
    let open = true;
    loadPlayerSheet().then(
      (module) => {
        if (open) setSheet(() => module.PlayerSheet);
      },
      () => {
        if (!open) return;
        toast.error(
          <span lang={featureMessageLanguage(lang)} dir="ltr">
            {panelMessages(lang).loadFailed}
          </span>,
        );
        onClose();
      },
    );
    return () => {
      open = false;
    };
    // The page passes a new onClose on every render; one attempt per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return Sheet ? <Sheet {...props} /> : null;
}

/** The case to settle and who plays come first; the figures and the list follow. */
export function SquadPage() {
  const { career: ready, settling, update: save, saving, status, isLoading } = useCareer();
  const update = useAnnouncedUpdate(save);
  const paid = usePaidCareerChanges({ career: ready, saving, status, update: save });
  const { locked } = paid;
  // Swapping a starter saves the career; keep the page in place meanwhile.
  const career = ready ?? settling;
  const { lang } = useT();
  const words = squadMessages(lang);
  const first = squadFirstMessages(lang);
  const locale = featureMessageLanguage(lang);
  const [sheet, setSheet] = useState<Player | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [wholeRoom, setWholeRoom] = useState(false);
  useMarkOnboardingVisit(career?.clubId, "squad");
  useEffect(() => {
    // Only a head start: if it fails, opening a player asks again.
    loadPlayerSheet().catch(() => undefined);
  }, []);
  if (!career) return <NoCareer loading={isLoading} />;
  // What he would change here belongs to a team this coach no longer has.
  if (career.sacked)
    return (
      <GameShell career={career}>
        <NoClub />
      </GameShell>
    );

  const players = Object.values(career.players)
    .filter((p) => p.clubId === career.clubId)
    .map((p) => playerForDisplay(p, career));
  const average = (read: (p: Player) => number) =>
    players.reduce((sum, p) => sum + read(p), 0) / Math.max(1, players.length);
  const count = (test: (p: Player) => boolean) => players.filter(test).length;
  const { injured, suspended, available } = squadAvailability(players);
  const grievances = detectUnhappy(career);
  const overall = average((p) => p.ovr);
  const condition = average((p) => p.condition);
  const morale = average((p) => p.morale);

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head">
          <h1>{words.title}</h1>
          <p>
            {fillMessage(available === 1 ? first.statusOne : first.status, {
              n: players.length,
              ok: available,
              formation: career.tactics.formation,
            })}
          </p>
        </header>

        <SquadFirst
          career={career}
          grievances={grievances}
          words={first}
          onReplace={(pid) => {
            // His reserves have to be on the page before the reader is sent to them.
            flushSync(() => setChosen(career.lineup.indexOf(pid)));
            document.getElementById("lineup-options")?.focus();
          }}
          onTalk={(pid) => {
            if (openTalk(pid)) return;
            // The room lists three at first, and he may be further down.
            flushSync(() => setWholeRoom(true));
            openTalk(pid);
          }}
        />

        <LineupEditor
          career={career}
          chosen={chosen}
          onChoose={setChosen}
          update={update}
          locked={locked}
          words={words}
        />

        <DressingRoom
          career={career}
          update={update}
          locked={locked}
          words={words}
          expanded={wholeRoom}
          onExpand={setWholeRoom}
        />

        <div className="file-ledger" role="group" aria-label={words.numbers}>
          <LedgerEntry
            label={words.overall}
            value={Math.round(overall)}
            hint={fillMessage(words.overallHint, { wages: formatWage(wageBill(players), locale) })}
          />
          <LedgerEntry
            label={words.condition}
            value={`${Math.round(condition)}%`}
            tone={toneFor(condition, { good: 82, warn: 65 })}
            hint={fillMessage(words.conditionHint, { injured, suspended })}
          />
          <LedgerEntry
            label={words.morale}
            value={`${Math.round(morale)}%`}
            tone={toneFor(morale)}
            hint={fillMessage(words.moraleHint, { n: grievances.length })}
          />
          <LedgerEntry
            label={words.age}
            value={average((p) => p.age).toLocaleString(locale, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}
            hint={fillMessage(words.ageHint, {
              a: count((p) => p.age <= 21),
              b: count((p) => p.age >= 22 && p.age <= 25),
              c: count((p) => p.age >= 26 && p.age <= 29),
              d: count((p) => p.age >= 30),
            })}
          />
        </div>

        <PlayerList
          career={career}
          players={players}
          update={update}
          locked={locked}
          onOpen={setSheet}
          locale={locale}
          words={words}
        />
        {players.some((p) => p.rosterSource === "generated") && (
          <p className="squad-source">{words.generated}</p>
        )}

        <NearViewport
          className="squad-map"
          load={loadSquadMap}
          props={{ players, starters: career.lineup, onOpen: setSheet }}
        />

        {career.sandbox ? null : (
          <details className="file-more">
            <summary>
              <span className="min-w-0 flex-1">
                <strong>{first.services}</strong>
                <small>{injured ? first.servicesInjured : first.servicesHint}</small>
              </span>
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <div className="squad-services">
              <InjuryRecoveryCard career={career} paid={paid} />
              <CareerUpgradesCard career={career} paid={paid} />
            </div>
          </details>
        )}
      </div>
      {sheet ? (
        <PlayerSheetWindow player={sheet} career={career} onClose={() => setSheet(null)} />
      ) : null}
    </GameShell>
  );
}
