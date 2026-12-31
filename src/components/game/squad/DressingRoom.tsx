import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { loanNote } from "@/components/game/loan-note";
import { SectionCard } from "@/components/game/screen-kit";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { worldFor } from "@/game/career-world";
import type { CareerState } from "@/game/types";
import { applyTalk, detectUnhappy, talkTo, type TalkAction } from "@/game/unhappy";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { squadFirstMessages } from "@/i18n/squad-first-messages";
import type { SquadMessages } from "@/i18n/squad-messages";
import { complaint, talkAnswer, talkMessages } from "@/i18n/talk-messages";
import { talkedThisRound, talkRowId } from "./room-talk";

const TALKS: readonly TalkAction[] = ["elogiar", "prometer", "multar", "liberar"];

/**
 * Vestiário: os insatisfeitos, o motivo e a conversa. Cada ação tem resultado
 * único por rodada (sem clicar até dar sorte) e promessa quebrada volta para
 * cobrar, com juros.
 *
 * Each complaint is one line that opens: twenty-eight buttons at once made the
 * room the longest block of the page.
 */
export function DressingRoom({
  career,
  update,
  locked,
  words,
  expanded,
  onExpand,
}: {
  career: CareerState;
  /** Returns false when the career could not take the change. */
  update: (next: CareerState) => boolean;
  /** A save is on its way, and another change would be refused. */
  locked: boolean;
  words: SquadMessages;
  /** Everyone who complains is listed, not only the first three. */
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
}) {
  const { lang } = useT();
  const codes = usePositionCodes();
  const talks = talkMessages(lang);
  const [result, setResult] = useState<{ pid: string; message: string; ok: boolean } | null>(null);
  const grievances = detectUnhappy(career);
  // Seven open complaints used to push the line-up two screens down.
  const visible = expanded ? grievances : grievances.slice(0, 3);
  // A talk that settles the complaint takes the player's row with it: the answer
  // then stands above the list, and takes the focus of the button that left.
  const settled = result !== null && !visible.some((g) => g.pid === result.pid);
  const answer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (settled) answer.current?.focus({ preventScroll: true });
  }, [settled]);
  const promises = career.promises ?? [];
  const world = worldFor(career);
  const { urgent } = squadFirstMessages(lang);

  function talk(pid: string, action: TalkAction) {
    const p = career.players[pid];
    const g = grievances.find((x) => x.pid === pid);
    if (!p || !g) return;
    if (talkedThisRound(career, pid)) return;
    const res = talkTo(career, p, g, action);
    if (!update(applyTalk(career, pid, action, res))) return;
    const message = fillMessage(talkAnswer(action, res.ok, talks), { name: p.name });
    setResult({ pid, message, ok: res.ok });
  }

  return (
    <SectionCard
      title={words.room}
      action={
        grievances.length ? (
          <span className="file-tag tone-warn">
            {fillMessage(grievances.length === 1 ? words.complaintsOne : words.complaintsMany, {
              n: grievances.length,
            })}
          </span>
        ) : null
      }
    >
      {settled ? (
        <Alert
          ref={answer}
          tabIndex={-1}
          variant={result.ok ? "success" : "warning"}
          className="mb-3"
        >
          {result.message}
        </Alert>
      ) : null}
      {grievances.length === 0 ? (
        <>
          <p className="font-semibold">{words.roomCalm}</p>
          <p className="text-muted-foreground">{words.roomCalmHint}</p>
        </>
      ) : (
        <ul id="dressing-room-list" className="file-folds squad-room">
          {visible.map((g) => {
            const p = career.players[g.pid];
            if (!p) return null;
            const bond = world.relationships[g.pid];
            const alreadyTalked = talkedThisRound(career, g.pid);
            const [reason, why] = complaint(g.reason, talks);
            const onLoan = loanNote(p, lang);
            return (
              <li key={g.pid}>
                <details id={talkRowId(g.pid)}>
                  <summary>
                    <span className="min-w-0 flex-1">
                      <strong>{p.name}</strong>
                      <small>
                        {codes[p.pos]} · {Math.round(p.ovr)}
                        {g.level === 3 ? ` · ${urgent}` : ""}
                      </small>
                    </span>
                    <span className={`file-tag ${g.level === 3 ? "tone-bad" : "tone-warn"}`}>
                      {reason}
                    </span>
                    <ChevronDown size={18} aria-hidden="true" />
                  </summary>
                  <p>{why}</p>
                  <p className="text-muted-foreground">
                    {fillMessage(words.bond, {
                      morale: Math.round(p.morale),
                      trust: Math.round(bond?.trust ?? 50),
                      respect: Math.round(bond?.respect ?? 50),
                    })}
                    {alreadyTalked ? ` · ${words.talked}` : ""}
                  </p>
                  {onLoan ? <p className="text-muted-foreground">{onLoan}</p> : null}
                  {result?.pid === g.pid ? (
                    <Alert variant={result.ok ? "success" : "warning"}>{result.message}</Alert>
                  ) : null}
                  <div className="squad-talks">
                    {/* No offer can come for a borrowed player: there is nothing to negotiate. */}
                    {TALKS.filter((a) => !onLoan || a !== "liberar").map((a) => (
                      <Button
                        key={a}
                        type="button"
                        variant="outline"
                        disabled={alreadyTalked || locked}
                        onClick={() => talk(g.pid, a)}
                      >
                        {talks[a]}
                      </Button>
                    ))}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}

      {grievances.length > 3 ? (
        <Button
          type="button"
          variant="ghost"
          aria-expanded={expanded}
          aria-controls="dressing-room-list"
          onClick={() => onExpand(!expanded)}
          className="mt-2 w-full"
        >
          {expanded ? words.showLess : fillMessage(words.showAll, { n: grievances.length })}
        </Button>
      ) : null}

      {promises.length > 0 ? (
        <div className="mt-4">
          <h3>{words.promises}</h3>
          <ul className="squad-promises">
            {promises.map((pr) => (
              <li key={pr.pid}>
                {fillMessage(words.promise, {
                  name: career.players[pr.pid]?.name ?? "?",
                  starts: pr.starts,
                  target: pr.target,
                  // The promise is judged as this round opens: the one before is the last that counts.
                  round: pr.untilRound - 1,
                })}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </SectionCard>
  );
}
