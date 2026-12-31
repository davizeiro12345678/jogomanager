import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { AskFirst } from "@/components/game/AskFirst";
import { focusTitle, useAnnouncedUpdate, useCareerChange } from "@/components/game/career-change";
import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { GameShell } from "@/components/game/GameShell";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import { CashAhead } from "@/components/game/market/CashAhead";
import { askMarket } from "@/components/game/market/market-filters";
import { biggestExpense, cashAhead, shortMoney, weekOf } from "@/components/game/market/money-week";
import { NoClub } from "@/components/game/NoClub";
import { RangeField } from "@/components/game/RangeField";
import { NoCareer, SectionCard } from "@/components/game/screen-kit";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { ChangingNumber } from "@/components/ui/changing-number";
import { type Tone, toneClass } from "@/components/ui/hud-tone";
import { supporterClimate, supporterOccupancy } from "@/game/career-world";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney } from "@/game/economy";
import { gateIncome } from "@/game/events";
import {
  OPERATING_PLAN_PRESETS,
  operatingPlanFor,
  updateOperatingPlan,
} from "@/game/finance-forecast";
import { financeLedgerFor, financialChange } from "@/game/financial-inputs";
import type { CareerState } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { financeLeversMessages } from "@/i18n/finance-levers-messages";
import { financeMessages } from "@/i18n/finance-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";
import "@/components/game/market/money-pages.css";

const RISK_TONE: Record<string, Tone> = { estável: "good", atenção: "warn", crítico: "bad" };
const SEATS = 5000;
const expansionCost = (career: CareerState) => Math.round((career.capacity / 1000) * 0.6 * 10) / 10;

/** The same career comes back when the club cannot pay for the work. */
function expandStadium(career: CareerState): CareerState {
  const cost = expansionCost(career);
  const finances = financialChange(career, 0, cost);
  const capacity = career.capacity + SEATS;
  if (!finances || finances.budget < 0 || capacity > 1_000_000) return career;
  const { season, round } = career;
  return {
    ...career,
    capacity,
    finances,
    financeLedger: [
      {
        id: `stadium-${season}-${round}-${career.capacity}`,
        season,
        round,
        kind: "infraestrutura" as const,
        label: "Ampliação do estádio",
        income: 0,
        expense: cost,
      },
      ...financeLedgerFor(career),
    ].slice(0, 96),
    news: [
      {
        id: `exp-${season}-${round}`,
        season,
        round,
        kind: "sistema" as const,
        title: "Estádio ampliado",
        body: `${CLUBS[career.clubId]!.name} agora comporta ${capacity.toLocaleString("pt-BR")} torcedores.`,
      },
      ...career.news,
    ].slice(0, 60),
  };
}

/** Why the money closes or not, how long it lasts, and what each change is worth. */
export function FinancesPage() {
  const { career: ready, settling, isLoading, saving, update } = useCareer();
  const { lang } = useT();
  const words = financeMessages(lang);
  const copy = financeLeversMessages(lang);
  const locale = featureMessageLanguage(lang);
  const change = useCareerChange(update);
  const keep = useAnnouncedUpdate(update);
  const [draft, setDraft] = useState<number | null>(null);
  // Each choice saves the career; the page stays in place while it lands.
  const career = ready ?? settling;
  if (!career) return <NoCareer loading={isLoading} />;
  // What he would change here belongs to a team this coach no longer has.
  if (career.sacked)
    return (
      <GameShell career={career}>
        <NoClub />
      </GameShell>
    );

  const locked = saving || !ready;
  const money = (value: number) => formatMoney(value, 1, locale);
  const small = (value: number) => shortMoney(value, locale);
  /** Null when the difference would be written as zero. */
  const signed = (value: number) =>
    Math.round(Math.abs(value) * 1000) ? `${value < 0 ? "-" : "+"}${small(value)}` : null;
  const { finances, capacity } = career;

  const week = weekOf(career, true);
  const away = weekOf(career, false);
  const ahead = cashAhead(career);
  const last = ahead.weeks.at(-1);
  const drift = last ? last.closingCash - finances.budget : 0;
  const weeksLeft = week.runwayWeeks === null ? null : Math.floor(week.runwayWeeks);
  const state = week.net < 0 ? "short" : drift < 0 ? "drain" : "fine";

  const most = biggestExpense(week);
  const bills = Object.fromEntries(
    Object.keys(week.costs).map((name, i) => [name, words.bills.split("|")[i]!]),
  );
  const cutBy = Math.ceil((-week.net / week.costs.wages) * 100);
  const cause = [
    state === "short"
      ? fillMessage(copy.shortText, { away: small(away.net) })
      : state === "drain"
        ? fillMessage(ahead.weeks.length === 1 ? copy.drainTextOne : copy.drainText, {
            n: ahead.weeks.length,
            gap: small(drift),
          })
        : fillMessage(copy.fineText, { gap: small(week.net) }),
    state === "fine"
      ? last && signed(drift)
        ? fillMessage(ahead.weeks.length === 1 ? copy.risesOne : copy.rises, {
            n: ahead.weeks.length,
            gap: small(drift),
          })
        : ""
      : fillMessage(copy.biggest, {
          bill: bills[most]!.toLocaleLowerCase(locale),
          cost: small(week.costs[most]),
          n: Math.round((week.costs[most] / week.expense) * 100),
        }),
    state === "short" && most === "wages" && cutBy < 100
      ? fillMessage(copy.cutBy, { n: cutBy })
      : "",
  ];

  const plan = operatingPlanFor(career);
  const preset = OPERATING_PLAN_PRESETS.find((option) =>
    Object.entries(option.plan).every(([key, value]) => plan[key as keyof typeof plan] === value),
  );
  const worth = (next: CareerState) => signed(weekOf(next, true).net - week.net);
  const planWorth = (next: (typeof OPERATING_PLAN_PRESETS)[number]) => {
    const sum = worth(updateOperatingPlan(career, next.plan));
    return sum ? fillMessage(copy.perWeek, { sum }) : copy.same;
  };

  const price = draft ?? career.ticketPrice;
  const priced = { ...career, ticketPrice: price };
  const moved = price !== career.ticketPrice;
  const gate = signed(gateIncome(priced) - gateIncome(career));
  const crowd = (of: CareerState) =>
    Math.round(capacity * supporterOccupancy(of)).toLocaleString(locale);

  const cost = expansionCost(career);
  const fee = money(cost);
  const bigger = weekOf({ ...career, capacity: capacity + SEATS }, true).net - week.net;
  const afterWork = expandStadium(career);
  const workEnds = afterWork === career ? null : cashAhead(afterWork).endsIn;

  const flows = [
    { title: words.comes, names: words.sources, amounts: week.revenue, total: week.income },
    { title: words.goes, names: words.bills, amounts: week.costs, total: week.expense },
  ].map(({ title, names, amounts, total }) => ({
    title,
    total,
    rows: Object.values(amounts)
      .map((amount, i) => ({ name: names.split("|")[i]!, amount }))
      .filter(({ amount }) => amount > 0)
      .sort((a, b) => b.amount - a.amount),
  }));
  const entries = financeLedgerFor(career).slice(0, 6);
  const season = finances.income - finances.spent;

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head">
          <h1>{words.title}</h1>
          <p>
            <strong className={`${toneClass[RISK_TONE[week.risk]!]} text-tone`}>
              {words[week.risk]}
            </strong>{" "}
            {ahead.overdrawn
              ? fillMessage(copy.red, { cash: money(finances.budget) })
              : weeksLeft === null
                ? words.growing
                : fillMessage(weeksLeft === 1 ? words.runwayOne : words.runway, {
                    n: weeksLeft,
                  })}{" "}
            {ahead.endsIn === null ? null : fillMessage(copy.calendar, { n: ahead.endsIn })}
          </p>
        </header>

        <section
          className={`file-decision ${toneClass[state === "short" ? "bad" : state === "drain" ? "warn" : "good"]}`}
          aria-labelledby="finance-decision"
        >
          <div>
            <h2 id="finance-decision">
              {state === "short"
                ? fillMessage(copy.shortTitle, { gap: small(week.net) })
                : state === "drain"
                  ? copy.drainTitle
                  : copy.fineTitle}
            </h2>
            <p>{cause.filter(Boolean).join(" ")}</p>
          </div>
          {state === "fine" ? null : (
            <div className="file-decision-actions">
              {most === "wages" ? (
                <Link
                  to="/transfers"
                  className={buttonVariants()}
                  onClick={() => askMarket({ kind: "wages" })}
                >
                  {copy.cut}
                </Link>
              ) : (
                <Button type="button" onClick={() => focusTitle("finance-levers")}>
                  {copy.seeLevers}
                </Button>
              )}
            </div>
          )}
        </section>

        <div className="file-ledger">
          <LedgerEntry
            label={words.cash}
            value={<ChangingNumber value={finances.budget} format={money} />}
            {...(last && {
              hint: fillMessage(ahead.weeks.length === 1 ? copy.cashHintOne : copy.cashHint, {
                n: ahead.weeks.length,
                cash: money(last.closingCash),
              }),
            })}
          />
          <LedgerEntry
            label={words.net}
            value={money(week.net)}
            tone={week.net < 0 ? "bad" : "good"}
            hint={fillMessage(copy.awayHint, { sum: money(away.net) })}
          />
          <LedgerEntry
            label={copy.ratio}
            value={`${Math.round(week.wageRatio * 100)}%`}
            tone={week.wageRatio > 0.85 ? "bad" : week.wageRatio > 0.68 ? "warn" : "good"}
            hint={copy.ratioHint}
          />
          <LedgerEntry
            label={copy.season}
            value={money(season)}
            tone={season < 0 ? "bad" : "good"}
            hint={fillMessage(copy.seasonHint, {
              in: money(finances.income),
              out: money(finances.spent),
            })}
          />
        </div>

        <div className="file-stack">
          {ahead.weeks.length ? <CashAhead cash={finances.budget} ahead={ahead} /> : null}

          <SectionCard id="finance-levers" className="money-anchor" title={copy.levers}>
            <div className="money-levers">
              <div>
                <h3>{words.ticket}</h3>
                <RangeField
                  label={words.price}
                  value={price}
                  text={`€${price}`}
                  min={15}
                  max={140}
                  step={5}
                  onChange={setDraft}
                />
                <div aria-live="polite" className="text-sm">
                  <p>
                    {moved
                      ? fillMessage(gate ? copy.gate : copy.gateSame, {
                          sum: gate ?? "",
                          p: career.ticketPrice,
                        })
                      : fillMessage(copy.move, { p: career.ticketPrice })}
                  </p>
                  <p>
                    {fillMessage(copy.crowd, {
                      n: crowd(priced),
                      total: capacity.toLocaleString(locale),
                      now: crowd(career),
                    })}
                  </p>
                </div>
                <p className="file-note">
                  {words.ticketHint} {words[supporterClimate(career)]}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-3"
                  disabled={locked || !moved}
                  onClick={() => {
                    const ticketPrice = Math.max(15, Math.min(140, price));
                    if (keep({ ...career, ticketPrice })) setDraft(null);
                  }}
                >
                  {words.usePrice}
                </Button>
              </div>

              <div>
                <h3>{words.plan}</h3>
                <ChoiceGroup
                  label={words.planHint}
                  locked={locked}
                  value={preset?.id}
                  options={OPERATING_PLAN_PRESETS.map((option) => ({
                    value: option.id,
                    title: words[option.id],
                    hint: `${words[`${option.id}Hint`]} ${option === preset ? copy.now : planWorth(option)}`,
                  }))}
                  onChange={(id) => {
                    const chosen = OPERATING_PLAN_PRESETS.find((option) => option.id === id)!;
                    keep(updateOperatingPlan(career, chosen.plan));
                  }}
                />
              </div>

              <div>
                <h3>{words.stadium}</h3>
                <p className="money-figure">
                  {fillMessage(words.seats, { n: capacity.toLocaleString(locale) })}
                </p>
                <p className="mt-1 text-sm">
                  {fillMessage(finances.budget < cost ? words.missing : words.expandCost, {
                    fee,
                    gap: small(cost - finances.budget),
                  })}{" "}
                  {signed(bigger) ? fillMessage(copy.perWeek, { sum: signed(bigger)! }) : copy.same}{" "}
                  {bigger > 0.001
                    ? fillMessage(copy.payback, {
                        n: Math.ceil(cost / bigger).toLocaleString(locale),
                      })
                    : null}
                </p>
                {finances.budget < cost ? null : (
                  <div className="money-actions mt-3">
                    <AskFirst
                      label={words.expand}
                      variant="outline"
                      yesVariant="outline"
                      disabled={locked || afterWork === career}
                      question={words.sure}
                      detail={[
                        fillMessage(words.sureText, {
                          fee,
                          n: (capacity + SEATS).toLocaleString(locale),
                        }),
                        fillMessage(copy.after, { cash: money(finances.budget - cost) }),
                        workEnds === null ? "" : fillMessage(copy.ends, { n: workEnds }),
                      ].join(" ")}
                      yes={words.expand}
                      no={words.keep}
                      onYes={() => change(career, { apply: expandStadium, refused: words.refused })}
                    />
                  </div>
                )}
              </div>
            </div>
          </SectionCard>

          <SectionCard title={words.week}>
            <div className="grid gap-6 md:grid-cols-2">
              {flows.map(({ title, rows, total }) => (
                <div key={title}>
                  <h3 className="money-split">
                    {title} <span className="font-mono">{money(total)}</span>
                  </h3>
                  <ul className="file-rows">
                    {rows.map(({ name, amount }) => (
                      <li key={name}>
                        <span className="flex-1">{name}</span>
                        <span className="font-mono">{small(amount)}</span>
                        <span className="money-share">{Math.round((amount / total) * 100)}%</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </SectionCard>

          {entries.length ? (
            <details className="file-more">
              <summary>
                <span className="min-w-0 flex-1">
                  <strong>{words.entries}</strong>
                  <small>
                    {fillMessage(entries.length === 1 ? copy.entriesHintOne : copy.entriesHint, {
                      n: entries.length,
                    })}
                  </small>
                </span>
                <ChevronDown size={18} aria-hidden="true" />
              </summary>
              <ul className="file-rows">
                {entries.map((entry) => {
                  const moved = entry.income - entry.expense;
                  return (
                    <li key={entry.id}>
                      <span className="min-w-0 flex-1">
                        {/* The game writes the detail in Portuguese only. */}
                        <strong>{locale === "pt" ? entry.label : words[entry.kind]}</strong>
                        <small>
                          {fillMessage(words.when, { s: entry.season, n: entry.round })}
                        </small>
                      </span>
                      <span
                        className={`${toneClass[moved < 0 ? "bad" : "good"]} text-tone font-mono font-bold`}
                      >
                        {signed(moved) ?? money(0)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </details>
          ) : null}
        </div>
      </div>
    </GameShell>
  );
}
