import { Link } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { StatePanel } from "@/components/ui/content-state";
import { matchReadiness, replacementsFor, swapStarter } from "@/game/career-desk";
import type { CareerState, Player } from "@/game/types";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import { fillMessage } from "@/i18n/feature-messages";
import { lineupBlockedMessages } from "@/i18n/lineup-blocked-messages";
import { useT } from "@/i18n/provider";
import type { SquadMessages } from "@/i18n/squad-messages";
import { type BenchRow, benchView } from "./bench-view";
import { LineupPitch } from "./LineupPitch";

/** Phones list the first five; the player list below reaches everyone. */
const SHOWN = 8;

/** After a swap the next name is under the same finger; a second tap is not for him. */
const SECOND_TAP_MS = 500;

/** The eleven on the pitch; choosing one lists who can take his place. */
export function LineupEditor({
  career,
  chosen,
  onChoose,
  update,
  locked,
  words,
}: {
  career: CareerState;
  /** The pressed place, or null while the coach has not chosen one. */
  chosen: number | null;
  onChoose: (slot: number | null) => void;
  /** Returns false when the career could not take the change. */
  update: (next: CareerState) => boolean;
  /** A save is on its way, and another change would be refused. */
  locked: boolean;
  words: SquadMessages;
}) {
  const { lang } = useT();
  const codes = usePositionCodes();
  const readiness = matchReadiness(career);
  const out = new Set(readiness.out.map((p) => p.id));
  const tired = new Set(readiness.tired.map((p) => p.id));
  const [swap, setSwap] = useState<{ in: Player; out: Player } | null>(null);
  const swappedAt = useRef(-SECOND_TAP_MS);
  // Said only while it is true: a save that fails puts the starter back, and
  // the list below can undo the change.
  const notice =
    swap && career.lineup.includes(swap.in.id) && !career.lineup.includes(swap.out.id)
      ? fillMessage(words.swapped, { in: swap.in.name, out: swap.out.name })
      : "";
  const noticeRef = useRef<HTMLParagraphElement>(null);
  // The pressed button leaves with the player, so the result takes the focus:
  // it is read aloud once and the next Tab continues from here.
  useEffect(() => {
    if (notice) noticeRef.current?.focus({ preventScroll: true });
  }, [notice]);
  // Someone who cannot play is the first thing to settle, so he opens chosen.
  const firstOut = career.lineup.findIndex((id) => out.has(id));
  const slot = chosen ?? (firstOut >= 0 ? firstOut : null);
  const leaving = slot === null ? undefined : career.players[career.lineup[slot] ?? ""];
  const options = slot === null || !leaving ? [] : replacementsFor(career, slot).slice(0, SHOWN);
  // Until a starter is chosen, this side answers who could help from the bench.
  const bench = leaving ? [] : benchView(career);
  const helps = ({ gain, fresher, keeper }: BenchRow) => keeper || fresher || gain > 0;
  const against = ({ starter, gain, fresher, keeper }: BenchRow) => {
    // The warning above the pitch already says why he comes first.
    if (keeper) return "";
    return fillMessage(
      fresher
        ? words.benchFresh
        : gain > 0
          ? words.benchGain
          : gain < 0
            ? words.benchLoss
            : words.benchSame,
      { n: Math.abs(gain), out: starter.name },
    );
  };
  const row = (player: Player, starter: Player, note: string, better: boolean) => (
    <li key={player.id}>
      <span className="file-pip tone-neutral">{codes[player.pos]}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate">{player.name}</span>
        <small>
          {words.colOvr} {Math.round(player.ovr)} · {words.colCondition}{" "}
          {Math.round(player.condition)}%
        </small>
        {note ? <small className={better ? "tone-good text-tone" : ""}>{note}</small> : null}
      </span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={locked}
        aria-label={fillMessage(words.enterLabel, { in: player.name, out: starter.name })}
        onClick={(event) => {
          if (event.timeStamp - swappedAt.current < SECOND_TAP_MS) return;
          if (!update(swapStarter(career, starter.id, player.id))) return;
          swappedAt.current = event.timeStamp;
          setSwap({ in: player, out: starter });
          onChoose(null);
        }}
      >
        {words.enter}
      </Button>
    </li>
  );

  return (
    <section className="squad-lineup" aria-labelledby="lineup-title">
      <div className="squad-lineup-pitch">
        <div className="squad-lineup-head">
          <h2 id="lineup-title">{words.lineup}</h2>
          <p>{words.lineupHint}</p>
        </div>
        {readiness.missing ? (
          <Alert variant="warning" className="mb-4">
            <TriangleAlert aria-hidden="true" />
            <AlertContent>
              {fillMessage(readiness.missing === 1 ? words.shortOne : words.shortMany, {
                n: readiness.missing,
              })}{" "}
              <Link to="/tactics" className="underline underline-offset-4">
                {words.toTactics}
              </Link>
            </AlertContent>
          </Alert>
        ) : readiness.verdict === "keeper" ? (
          <Alert variant="warning" className="mb-4">
            <TriangleAlert aria-hidden="true" />
            <AlertContent>{lineupBlockedMessages(lang).goalkeeper}</AlertContent>
          </Alert>
        ) : null}
        <LineupPitch
          formation={career.tactics.formation}
          label={fillMessage(words.pitch, { formation: career.tactics.formation })}
          starters={career.lineup.map((id) => career.players[id])}
          pressed={slot}
          onPress={(index) => {
            setSwap(null);
            onChoose(index);
          }}
          shirt={(player) =>
            out.has(player.id)
              ? { state: "bad", mark: <TriangleAlert size={18} />, note: words.starterOut }
              : tired.has(player.id)
                ? {
                    state: "warn",
                    mark: `${Math.round(player.condition)}%`,
                    note: words.starterTired,
                  }
                : { state: "ok", mark: player.number, note: "" }
          }
        />
      </div>

      <div className="squad-options">
        <p ref={noticeRef} tabIndex={-1} className="squad-notice">
          {notice}
        </p>
        {leaving ? (
          <>
            <h3 id="lineup-options" tabIndex={-1}>
              {fillMessage(words.pick, { name: leaving.name })}
            </h3>
            {options.length ? (
              <ul className="file-rows">
                {options.map((player) => row(player, leaving, "", false))}
              </ul>
            ) : (
              <StatePanel
                state={{
                  kind: "empty",
                  title: words.noReserves,
                  hint: words.noReservesHint,
                  action: (
                    <Link to="/transfers" className={buttonVariants({ variant: "outline" })}>
                      {words.market}
                    </Link>
                  ),
                }}
              />
            )}
          </>
        ) : bench.length ? (
          <>
            <h3>{words.bench}</h3>
            <p className="file-note mb-2">
              {bench.some(helps) ? words.benchHint : words.benchBest}
            </p>
            <ul className="file-rows">
              {bench.map((one) => row(one.player, one.starter, against(one), helps(one)))}
            </ul>
          </>
        ) : (
          <StatePanel
            state={{ kind: "empty", title: words.pickNobody, hint: words.pickNobodyHint }}
          />
        )}
      </div>
    </section>
  );
}
