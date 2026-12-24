import { Link } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";

import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { StatePanel } from "@/components/ui/content-state";
import { matchReadiness, replacementsFor, swapStarter } from "@/game/career-desk";
import { FORMATIONS } from "@/game/formations";
import type { CareerState, Player } from "@/game/types";
import { fillMessage } from "@/i18n/feature-messages";
import type { SquadMessages } from "@/i18n/squad-messages";
import { pitchPlaces } from "./pitch-places";

/** Phones list the first five; the player list below reaches everyone. */
const SHOWN = 8;

/** After a swap the next name is under the same finger; a second tap is not for him. */
const SECOND_TAP_MS = 500;

/** The eleven on the pitch; choosing one lists who can take his place. */
export function LineupEditor({
  career,
  update,
  locked,
  words,
}: {
  career: CareerState;
  /** Returns false when the career could not take the change. */
  update: (next: CareerState) => boolean;
  /** A save is on its way, and another change would be refused. */
  locked: boolean;
  words: SquadMessages;
}) {
  const readiness = matchReadiness(career);
  const out = new Set(readiness.out.map((p) => p.id));
  const tired = new Set(readiness.tired.map((p) => p.id));
  const [chosen, setChosen] = useState<number | null>(null);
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
        ) : null}
        <ul
          className="squad-pitch"
          aria-label={fillMessage(words.pitch, { formation: career.tactics.formation })}
        >
          {pitchPlaces(FORMATIONS[career.tactics.formation]).map((place, index) => {
            const player = career.players[career.lineup[index] ?? ""];
            if (!player) return null;
            const state = out.has(player.id) ? "out" : tired.has(player.id) ? "tired" : "ok";
            return (
              <li
                // The place on the pitch stays; who stands there changes.
                key={index}
                style={
                  {
                    top: `${place.top}%`,
                    "--side": place.side,
                    "--beside": place.beside,
                    "--below": place.below,
                  } as CSSProperties
                }
              >
                <button
                  type="button"
                  aria-pressed={slot === index}
                  data-state={state}
                  onClick={() => {
                    setSwap(null);
                    setChosen(index);
                  }}
                >
                  <span className="squad-shirt" aria-hidden="true">
                    {state === "out" ? (
                      <TriangleAlert size={18} />
                    ) : state === "tired" ? (
                      `${Math.round(player.condition)}%`
                    ) : (
                      player.number
                    )}
                  </span>
                  <span className="squad-shirt-name" aria-hidden="true">
                    {player.name.split(" ").at(-1)}
                  </span>
                  <span className="sr-only">
                    {player.name}
                    {state === "out"
                      ? `, ${words.starterOut}`
                      : state === "tired"
                        ? `, ${words.starterTired}`
                        : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="squad-options">
        <p ref={noticeRef} tabIndex={-1} className="squad-notice">
          {notice}
        </p>
        {leaving ? (
          <>
            <h3>{fillMessage(words.pick, { name: leaving.name })}</h3>
            {options.length ? (
              <ul className="file-rows">
                {options.map((player) => (
                  <li key={player.id}>
                    <span className="file-pip tone-neutral">{player.pos}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{player.name}</span>
                      <small>
                        {words.colOvr} {Math.round(player.ovr)} · {words.colCondition}{" "}
                        {Math.round(player.condition)}%
                      </small>
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={locked}
                      aria-label={fillMessage(words.enterLabel, {
                        in: player.name,
                        out: leaving.name,
                      })}
                      onClick={(event) => {
                        if (event.timeStamp - swappedAt.current < SECOND_TAP_MS) return;
                        if (!update(swapStarter(career, leaving.id, player.id))) return;
                        swappedAt.current = event.timeStamp;
                        setSwap({ in: player, out: leaving });
                        setChosen(null);
                      }}
                    >
                      {words.enter}
                    </Button>
                  </li>
                ))}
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
        ) : (
          <StatePanel
            state={{ kind: "empty", title: words.pickNobody, hint: words.pickNobodyHint }}
          />
        )}
      </div>
    </section>
  );
}
