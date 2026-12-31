import { useEffect, useRef, useState } from "react";

import { RangeField } from "@/components/game/RangeField";
import { useDialogLife } from "@/components/game/dialog-life";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toneClass } from "@/components/ui/hud-tone";
import { agentConversation, agentOpener, agentReact } from "@/game/agent";
import { formatMoney, formatWage } from "@/game/economy";
import { safeMoney } from "@/game/financial-inputs";
import {
  askingPrice,
  clubName,
  negotiate,
  quoteRealSigning,
  type RealTarget,
  signRealPlayer,
  wageAsk,
  windowOpen,
} from "@/game/realMarket";
import type { CareerState } from "@/game/types";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { marketCompareMessages } from "@/i18n/market-compare-messages";
import { agentOpening, negotiationMessages } from "@/i18n/negotiation-messages";
import { useT } from "@/i18n/provider";
import { endTalk, keepTalk, keptTalk } from "./agent-talks";
import { shortMoney } from "./money-week";

/** Long enough for a double tap to end, too short to be noticed by who reads the answer. */
const SIGN_AFTER_MS = 600;

/** Offer, answer, signature: one button at a time says what comes next. */
export function NegotiationDialog({
  target,
  career,
  update,
  onClose,
}: {
  target: RealTarget;
  career: CareerState;
  update: (next: CareerState) => boolean;
  onClose: () => void;
}) {
  const { lang } = useT();
  const codes = usePositionCodes();
  const life = useDialogLife(onClose);
  const words = negotiationMessages(lang);
  const compare = marketCompareMessages(lang);
  const locale = featureMessageLanguage(lang);
  const money = (value: number) => formatMoney(value, 1, locale);
  const club = clubName(target.clubId);
  const ask = askingPrice(target, career);
  const wanted = wageAsk(target);

  // Opened again in the same round, the talks go on from where they stopped.
  const [before] = useState(() => keptTalk(career, target.id));
  const [fee, setFee] = useState(before?.fee ?? ask);
  const [wage, setWage] = useState(wanted);
  const [loan, setLoan] = useState(false);
  const [attempt, setAttempt] = useState(before?.attempt ?? 0);
  const [agreed, setAgreed] = useState(before?.agreed ?? false);
  const agreedAt = useRef(0);
  const [conv, setConv] = useState(() => before?.conv ?? agentConversation(target.id));
  const [log, setLog] = useState(
    () =>
      before?.log ?? [agentOpening(conv.agent, locale, agentOpener(conv.agent, target.name, club))],
  );
  // A kept agreement opens with "Sign" in place: the tap that opened it does not count either.
  useEffect(() => {
    agreedAt.current = performance.now();
  }, []);

  const agentFee = safeMoney(fee * (conv.agent.feePct / 100));
  const quote = quoteRealSigning(career, target, { fee, wage, loan, agentFee });
  const cash = career.finances.budget;
  /** What the cash lacks once four weeks of bills are kept. */
  const short = safeMoney(quote.upfrontCost + quote.reserveRequired - cash);
  const obstacle = !windowOpen(career)
    ? words.closed
    : !quote.affordable
      ? short > 0
        ? words.noCash
        : words.invalid
      : wage < wanted
        ? words.lowWage
        : null;

  function propose() {
    // The agent answers first: he may warm to it, push back or walk away.
    const ratio = ask > 0 ? fee / ask : 1;
    const seed = `${target.id}-${career.season}-${career.round}-${attempt}`;
    const warned = conv.deadlineGiven;
    const heard = { ...conv };
    const reply = agentReact(heard, target.name, ratio, ask, seed);
    const answered = (lines: string[], onTable: number, deal: boolean) => {
      const talk = {
        conv: heard,
        attempt: attempt + 1,
        log: [...lines, ...log],
        fee: onTable,
        agreed: deal,
      };
      setConv(talk.conv);
      setAttempt(talk.attempt);
      setLog(talk.log);
      setFee(talk.fee);
      setAgreed(talk.agreed);
      keepTalk(career, target.id, talk);
    };
    const kind = reply.walkedAway
      ? "gone"
      : ratio >= 1
        ? "yes"
        : reply.counter === undefined
          ? "insult"
          : heard.deadlineGiven && !warned
            ? "last"
            : ratio >= 0.8
              ? "close"
              : "hard";
    const line =
      locale === "pt"
        ? reply.line
        : fillMessage(words[kind], { name: target.name, fee: money(reply.counter ?? ask) });
    if (reply.walkedAway) return answered([line], fee, false);

    const answer = negotiate(career, target, fee, attempt);
    // The club may accept less than the agent asked for; the deal closes at his number.
    const next = (answer.status === "counter" && answer.counter) || reply.counter;
    const said =
      answer.status === "accepted" && next && next !== fee ? "acceptedAt" : answer.status;
    const told = answer.status === "rejected" ? fee : (next ?? fee);
    const deal = answer.status === "accepted";
    if (deal) agreedAt.current = performance.now();
    answered([fillMessage(words[said], { club, fee: money(told) }), line], next || fee, deal);
  }

  function sign() {
    // "Send" became "Sign" under the finger: the second tap of a double tap is not a signature.
    if (!life.open || performance.now() - agreedAt.current < SIGN_AFTER_MS) return;
    const signed = update(
      signRealPlayer(career, target, { fee, wage, loan, agentFee, agentName: conv.agent.name }),
    );
    // Closing would throw away an agreed deal that the career did not record.
    if (signed) {
      endTalk(target.id);
      life.close();
    } else setLog([words.notSaved, ...log]);
  }

  return (
    <Dialog open={life.open} onOpenChange={life.onOpenChange}>
      <DialogContent lang={locale} dir="ltr" onCloseAutoFocus={life.onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle className="pe-12">
            {fillMessage(words.title, { name: target.name })}
          </DialogTitle>
          <DialogDescription>
            {fillMessage(words.person, {
              pos: codes[target.pos],
              age: target.age,
              ovr: target.ovr,
              club,
            })}
          </DialogDescription>
        </DialogHeader>

        {conv.walkedAway ? null : (
          <dl className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 border-y border-border py-3 text-sm">
            <dt className="font-semibold">{compare.after}</dt>
            <dd
              className={`${toneClass[short > 0 ? "bad" : "good"]} text-tone text-end font-mono text-xl font-bold`}
            >
              {money(quote.cashAfterSigning)}
            </dd>
            {short > 0 ? (
              <>
                <dt className="font-semibold">{compare.short}</dt>
                <dd className="text-end font-mono font-bold">{shortMoney(short, locale)}</dd>
              </>
            ) : null}
            <dt className="text-muted-foreground">{words.cost}</dt>
            <dd className="text-end font-mono">{formatMoney(quote.upfrontCost, 2, locale)}</dd>
            <dt className="text-muted-foreground">{words.reserve}</dt>
            <dd className="text-end font-mono">{formatMoney(quote.reserveRequired, 2, locale)}</dd>
          </dl>
        )}

        <div className="text-sm">
          <p className="font-semibold">{fillMessage(words.agent, { name: conv.agent.name })}</p>
          <p className="text-muted-foreground">
            {words[conv.agent.persona]}{" "}
            {fillMessage(words.commission, { pct: conv.agent.feePct, fee: money(agentFee) })}.{" "}
            {fillMessage(words.patience, {
              n: Math.max(0, conv.patienceLeft),
              total: conv.agent.patience,
            })}
            .
          </p>
          <ol
            role="log"
            aria-label={words.talks}
            tabIndex={0}
            className="mt-3 grid max-h-32 gap-2 overflow-y-auto border-s-2 border-border ps-3 text-muted-foreground"
          >
            {log.map((line, i) => (
              <li key={log.length - i} className={i ? undefined : "text-foreground"}>
                {line}
              </li>
            ))}
          </ol>
        </div>

        {conv.walkedAway ? (
          <Alert variant="destructive">
            <AlertContent>{words.left}</AlertContent>
          </Alert>
        ) : (
          <>
            <RangeField
              label={words.fee}
              value={fee}
              text={money(fee)}
              hint={fillMessage(words.asked, { value: money(ask) })}
              min={Math.max(0.3, Math.round(ask * 0.4 * 10) / 10)}
              max={Math.round(ask * 2 * 10) / 10}
              step={0.1}
              onChange={(value) => {
                setFee(value);
                setAgreed(false);
              }}
            />
            <RangeField
              label={words.wage}
              value={wage}
              text={formatWage(wage, locale)}
              hint={fillMessage(words.asked, { value: formatWage(wanted, locale) })}
              min={Math.round(wanted * 0.5)}
              max={Math.round(wanted * 2)}
              onChange={setWage}
            />
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-primary"
                checked={loan}
                onChange={(e) => setLoan(e.target.checked)}
              />
              {words.loan}
            </label>
            {obstacle ? (
              <p role="status" className="text-sm text-warning">
                {obstacle}
              </p>
            ) : null}
            <Button
              type="button"
              disabled={agreed && Boolean(obstacle)}
              onClick={agreed ? sign : propose}
            >
              {agreed ? words.sign : words.send}
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
