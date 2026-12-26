import { useState } from "react";

import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { type CareerChangeRequest, ConfirmChange } from "@/components/game/ConfirmChange";
import { GameShell } from "@/components/game/GameShell";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import { RangeField } from "@/components/game/RangeField";
import { NoCareer, SectionCard } from "@/components/game/screen-kit";
import { Button } from "@/components/ui/button";
import { type Tone, toneClass } from "@/components/ui/hud-tone";
import { supporterClimate, supporterOccupancy } from "@/game/career-world";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney } from "@/game/economy";
import { gateIncome } from "@/game/events";
import {
  OPERATING_PLAN_PRESETS,
  operatingPlanFor,
  projectWeeklyFinance,
  updateOperatingPlan,
} from "@/game/finance-forecast";
import { financeLedgerFor, financialChange } from "@/game/financial-inputs";
import { computeTable } from "@/game/season";
import type { CareerState } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { financeMessages } from "@/i18n/finance-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";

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

/** Is the money enough, and the three things that change it. */
export function FinancesPage() {
  const { career: ready, settling, isLoading, saving, update } = useCareer();
  const { lang } = useT();
  const words = financeMessages(lang);
  const locale = featureMessageLanguage(lang);
  const [draft, setDraft] = useState<number | null>(null);
  const [request, setRequest] = useState<CareerChangeRequest | null>(null);
  // Each choice saves the career; the page stays in place while it lands.
  const career = ready ?? settling;
  if (!career) return <NoCareer loading={isLoading} />;

  const locked = saving || !ready;
  const money = (value: number) => formatMoney(value, 1, locale);
  const { finances, capacity } = career;
  const position =
    computeTable(career).findIndex((row) => row.clubId === career.clubId) + 1 || career.objective;
  const forecast = projectWeeklyFinance(career, { position, won: false, homeGame: true });
  const weeksLeft = forecast.runwayWeeks === null ? null : Math.floor(forecast.runwayWeeks);
  const plan = operatingPlanFor(career);
  const preset = OPERATING_PLAN_PRESETS.find((option) =>
    Object.entries(option.plan).every(([key, value]) => plan[key as keyof typeof plan] === value),
  );
  const price = draft ?? career.ticketPrice;
  const priced = { ...career, ticketPrice: price };
  const cost = expansionCost(career);
  const fee = money(cost);
  const flows = [
    { title: words.comes, names: words.sources, amounts: forecast.revenue, total: forecast.income },
    { title: words.goes, names: words.bills, amounts: forecast.costs, total: forecast.expense },
  ];
  const entries = financeLedgerFor(career).slice(0, 6);

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head">
          <h1>{words.title}</h1>
          <p>
            <strong className={`${toneClass[RISK_TONE[forecast.risk]!]} text-tone`}>
              {words[forecast.risk]}
            </strong>{" "}
            {weeksLeft === null
              ? words.growing
              : fillMessage(weeksLeft === 1 ? words.runwayOne : words.runway, { n: weeksLeft })}
          </p>
        </header>

        <div className="file-ledger">
          <LedgerEntry
            label={words.cash}
            value={money(finances.budget)}
            hint={fillMessage(words.cashHint, { n: Math.round(forecast.wageRatio * 100) })}
          />
          <LedgerEntry
            label={words.net}
            value={money(forecast.net)}
            tone={forecast.net < 0 ? "bad" : "good"}
            hint={words.netHint}
          />
          <LedgerEntry label={words.income} value={money(finances.income)} hint={words.season} />
          <LedgerEntry label={words.spent} value={money(finances.spent)} hint={words.season} />
        </div>

        <div className="file-stack">
          <SectionCard title={words.plan}>
            <ChoiceGroup
              label={words.planHint}
              locked={locked}
              value={preset?.id}
              options={OPERATING_PLAN_PRESETS.map(({ id }) => ({
                value: id,
                title: words[id],
                hint: words[`${id}Hint`],
              }))}
              onChange={(id) => {
                const chosen = OPERATING_PLAN_PRESETS.find((option) => option.id === id)!;
                update(updateOperatingPlan(career, chosen.plan));
              }}
            />
          </SectionCard>

          <div className="file-stack file-pair items-start">
            <SectionCard title={words.ticket}>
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
                  {fillMessage(words.crowd, {
                    n: Math.round(capacity * supporterOccupancy(priced)).toLocaleString(locale),
                    total: capacity.toLocaleString(locale),
                  })}
                </p>
                <p>{fillMessage(words.gate, { fee: money(gateIncome(priced)) })}</p>
              </div>
              <p className="file-note mt-2">
                {words.ticketHint} {words[supporterClimate(career)]}
              </p>
              <Button
                type="button"
                className="mt-4"
                disabled={locked || price === career.ticketPrice}
                onClick={() => {
                  if (update({ ...career, ticketPrice: Math.max(15, Math.min(140, price)) }))
                    setDraft(null);
                }}
              >
                {words.usePrice}
              </Button>
            </SectionCard>

            <SectionCard title={words.stadium}>
              <p className="font-mono text-xl font-bold">
                {fillMessage(words.seats, { n: capacity.toLocaleString(locale) })}
              </p>
              <p className="file-note mt-2">
                {fillMessage(finances.budget < cost ? words.missing : words.expandCost, {
                  fee,
                  gap: money(cost - finances.budget),
                })}
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                disabled={locked || finances.budget < cost}
                onClick={() =>
                  setRequest({
                    title: words.sure,
                    text: fillMessage(words.sureText, {
                      fee,
                      n: (capacity + SEATS).toLocaleString(locale),
                    }),
                    action: words.expand,
                    keep: words.keep,
                    refused: words.refused,
                    apply: expandStadium,
                  })
                }
              >
                {words.expand}
              </Button>
            </SectionCard>
          </div>

          <SectionCard title={words.week}>
            <div className="grid gap-6 md:grid-cols-2">
              {flows.map(({ title, names, amounts, total }) => (
                <div key={title}>
                  <h3 className="flex justify-between gap-3">
                    {title} <span className="font-mono">{money(total)}</span>
                  </h3>
                  <ul className="file-rows">
                    {Object.values(amounts).map((amount, i) =>
                      amount ? (
                        <li key={names.split("|")[i]}>
                          <span className="flex-1">{names.split("|")[i]}</span>
                          <span className="font-mono">{formatMoney(amount, 2, locale)}</span>
                        </li>
                      ) : null,
                    )}
                  </ul>
                </div>
              ))}
            </div>
          </SectionCard>

          {entries.length ? (
            <SectionCard title={words.entries}>
              <ul className="file-rows">
                {entries.map((entry) => {
                  const change = entry.income - entry.expense;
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
                        className={`${toneClass[change < 0 ? "bad" : "good"]} text-tone font-mono font-bold`}
                      >
                        {change > 0 ? "+" : ""}
                        {money(change)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </SectionCard>
          ) : null}
        </div>
      </div>
      {request ? (
        <ConfirmChange
          request={request}
          career={career}
          update={update}
          onClose={() => setRequest(null)}
        />
      ) : null}
    </GameShell>
  );
}
