import { useEffect, useState, type ComponentProps } from "react";
import { toast } from "sonner";

import { playerForDisplay } from "@/game/player-development";

import { GameShell } from "@/components/game/GameShell";

import { LedgerEntry } from "@/components/game/LedgerEntry";
import { NoCareer } from "@/components/game/screen-kit";
import { DressingRoom } from "@/components/game/squad/DressingRoom";
import { LineupEditor } from "@/components/game/squad/LineupEditor";
import { PlayerList } from "@/components/game/squad/PlayerList";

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

/** Who plays comes first; the figures, the list and the talks follow. */
export function SquadPage() {
  const { career: ready, settling, update, saving, status, isLoading } = useCareer();
  const paid = usePaidCareerChanges({ career: ready, saving, status, update });
  const { locked } = paid;
  // Swapping a starter saves the career; keep the page in place meanwhile.
  const career = ready ?? settling;
  const { lang } = useT();
  const words = squadMessages(lang);
  const locale = featureMessageLanguage(lang);
  const [sheet, setSheet] = useState<Player | null>(null);
  useMarkOnboardingVisit(career?.clubId, "squad");
  useEffect(() => {
    // Only a head start: if it fails, opening a player asks again.
    loadPlayerSheet().catch(() => undefined);
  }, []);
  if (!career) return <NoCareer loading={isLoading} />;

  const players = Object.values(career.players)
    .filter((p) => p.clubId === career.clubId)
    .map((p) => playerForDisplay(p, career));
  const average = (read: (p: Player) => number) =>
    players.reduce((sum, p) => sum + read(p), 0) / Math.max(1, players.length);
  const count = (test: (p: Player) => boolean) => players.filter(test).length;
  const { injured, suspended } = squadAvailability(players);
  const overall = average((p) => p.ovr);
  const condition = average((p) => p.condition);
  const morale = average((p) => p.morale);

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="squad-head">
          <h1>{words.title}</h1>
          <p>
            {fillMessage(words.summary, {
              n: players.length,
              formation: career.tactics.formation,
            })}
            {" · "}
            {fillMessage(words.sectors, {
              gk: count((p) => p.pos === "GK"),
              df: count((p) => p.pos === "DF"),
              mf: count((p) => p.pos === "MF"),
              fw: count((p) => p.pos === "FW"),
            })}
          </p>
        </header>

        <LineupEditor career={career} update={update} locked={locked} words={words} />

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
            hint={fillMessage(words.moraleHint, { n: detectUnhappy(career).length })}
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

        <NearViewport
          className="mt-8 min-h-[34rem]"
          load={loadSquadMap}
          props={{ players, starters: career.lineup, onOpen: setSheet }}
        />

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

        <div className="squad-more">
          <DressingRoom career={career} update={update} locked={locked} words={words} />
          <InjuryRecoveryCard career={career} paid={paid} />
          <CareerUpgradesCard career={career} paid={paid} />
        </div>
      </div>
      {sheet ? (
        <PlayerSheetWindow player={sheet} career={career} onClose={() => setSheet(null)} />
      ) : null}
    </GameShell>
  );
}
