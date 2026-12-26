import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";

import { Crest } from "@/components/game/Crest";
import { type CareerChangeRequest, ConfirmChange } from "@/components/game/ConfirmChange";
import { GameShell } from "@/components/game/GameShell";
import { loanNote } from "@/components/game/loan-note";
import { NegotiationDialog } from "@/components/game/market/NegotiationDialog";
import { SellPanel } from "@/components/game/market/SellPanel";
import { RangeField } from "@/components/game/RangeField";
import { EmptyState, NoCareer, SectionCard, SkeletonRows } from "@/components/game/screen-kit";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/ui/content-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useListMotion } from "@/components/ui/use-list-motion";
import { acceptOffer, rejectOffer } from "@/game/career";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney, formatWage, wageBill } from "@/game/economy";
import { ownsRealPlayer } from "@/game/player-identity";
import { askingPrice, clubName, type RealTarget, toTarget, windowOpen } from "@/game/realMarket";
import type { CareerState } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { marketMessages } from "@/i18n/market-messages";
import { useT } from "@/i18n/provider";
import { searchRealPlayers } from "@/lib/football.functions";
import "@/components/game/career-file.css";

const EVERYONE = { q: "", pos: "ALL", maxAge: 40, minOvr: 60, page: 0 };

/** Offers wait for an answer first; then who may arrive, then who may leave. */
export function TransfersPage() {
  const { career: ready, settling, update, saving, isLoading } = useCareer();
  const { lang } = useT();
  const words = marketMessages(lang);
  const locale = featureMessageLanguage(lang);
  const [target, setTarget] = useState<RealTarget | null>(null);
  const [leaving, setLeaving] = useState<CareerChangeRequest | null>(null);
  const offerRows = useListMotion<HTMLUListElement>();
  // Each deal saves the career; the page stays in place while it lands.
  const career = ready ?? settling;
  if (!career) return <NoCareer loading={isLoading} />;

  const locked = saving || !ready;
  const money = (value: number) => formatMoney(value, 1, locale);
  const squad = Object.values(career.players).filter((p) => p.clubId === career.clubId);
  const { round } = career;
  const offers = career.offers.filter((o) => career.players[o.playerId] && CLUBS[o.clubId]);

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head">
          <h1>{words.title}</h1>
          <p>
            {fillMessage(words.cash, {
              cash: money(career.finances.budget),
              wages: formatWage(wageBill(squad), locale),
            })}
          </p>
          <p>
            {windowOpen(career)
              ? fillMessage(words.openNow, { n: round <= 4 ? 4 : 22 })
              : round < 19 && career.fixtures.some((f) => f.round >= 19)
                ? fillMessage(words.shut, { n: 19 })
                : words.shutLong}
          </p>
        </header>

        <div className="file-stack">
          {offers.length ? (
            <SectionCard title={words.offers}>
              <ul ref={offerRows} className="file-rows">
                {offers.map((o) => {
                  const player = career.players[o.playerId]!;
                  const club = CLUBS[o.clubId]!;
                  const values = { player: player.name, club: club.name, fee: money(o.amount) };
                  const onLoan = loanNote(player, lang);
                  return (
                    <li key={o.id} className="flex-wrap">
                      <Crest club={club} size={32} detail="simple" />
                      <span className="min-w-48 flex-1">
                        <strong>{fillMessage(words.offer, values)}</strong>
                        <small>
                          {fillMessage(words.offerHint, {
                            ...values,
                            pos: player.pos,
                            ovr: Math.round(player.ovr),
                            n: o.expiresRound,
                          })}
                        </small>
                        {onLoan ? <small>{onLoan}</small> : null}
                      </span>
                      <span className="flex gap-2">
                        {onLoan ? null : (
                          <Button
                            type="button"
                            disabled={locked}
                            onClick={() =>
                              setLeaving({
                                keep: words.keep,
                                refused: words.refused,
                                title: fillMessage(words.sureSell, values),
                                text: fillMessage(words.sureSellText, values),
                                action: words.sell,
                                apply: (now) => acceptOffer(now, o.id),
                              })
                            }
                          >
                            {words.sell}
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          disabled={locked}
                          onClick={() => update(rejectOffer(career, o.id))}
                        >
                          {words.refuse}
                        </Button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </SectionCard>
          ) : null}

          <div className="file-stack file-pair items-start">
            <Search career={career} onPick={setTarget} />
            <SellPanel career={career} locked={locked} onLeave={setLeaving} />
          </div>
        </div>
      </div>

      {target ? (
        <NegotiationDialog
          key={target.id}
          target={target}
          career={career}
          update={update}
          onClose={() => setTarget(null)}
        />
      ) : null}
      {leaving ? (
        <ConfirmChange
          request={leaving}
          career={career}
          update={update}
          onClose={() => setLeaving(null)}
        />
      ) : null}
    </GameShell>
  );
}

function Search({ career, onPick }: { career: CareerState; onPick: (target: RealTarget) => void }) {
  const { lang } = useT();
  const words = marketMessages(lang);
  const copy = careerScreenMessages(lang);
  const locale = featureMessageLanguage(lang);
  const search = useServerFn(searchRealPlayers);
  const [filters, setFilters] = useState(EVERYONE);
  const change = (next: Partial<typeof EVERYONE>) => setFilters({ ...filters, page: 0, ...next });
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["market", filters],
    queryFn: () => search({ data: filters }),
    retry: 1,
    staleTime: 60_000,
  });
  const signed = useMemo(() => new Set(career.transferredIn ?? []), [career.transferredIn]);
  const rows = (data?.rows ?? [])
    .map(toTarget)
    .filter((t) => !signed.has(t.id) && t.clubId !== career.clubId && !ownsRealPlayer(career, t));

  return (
    <SectionCard title={words.search}>
      <div className="file-stack">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={words.name}>
            <Input
              type="search"
              value={filters.q}
              onChange={(e) => change({ q: e.target.value })}
            />
          </Field>
          <Field label={words.pos}>
            <NativeSelect value={filters.pos} onChange={(e) => change({ pos: e.target.value })}>
              <option value="ALL">{words.every}</option>
              {(["gk", "df", "mf", "fw"] as const).map((pos) => (
                <option key={pos} value={pos.toUpperCase()}>
                  {words[pos]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <RangeField
            label={words.age}
            value={filters.maxAge}
            text={String(filters.maxAge)}
            min={17}
            max={40}
            onChange={(maxAge) => change({ maxAge })}
          />
          <RangeField
            label={words.level}
            value={filters.minOvr}
            text={String(filters.minOvr)}
            min={50}
            max={92}
            onChange={(minOvr) => change({ minOvr })}
          />
        </div>

        {isFetching && !rows.length ? (
          <SkeletonRows rows={6} label={words.searching} />
        ) : isError && !data ? (
          <StatePanel
            state={{
              kind: "error",
              title: copy.marketUnavailable,
              hint: words.kept,
              onRetry: () => void refetch(),
              retryLabel: copy.tryAgain,
            }}
          />
        ) : rows.length ? (
          <ul className="file-rows">
            {rows.map((t) => {
              const club = CLUBS[t.clubId];
              return (
                <li key={t.id} className="flex-wrap">
                  {club ? <Crest club={club} size={32} detail="simple" /> : null}
                  <span className="min-w-40 flex-1">
                    <strong>{t.name}</strong>
                    <small>
                      {fillMessage(words.person, {
                        pos: t.pos,
                        age: t.age,
                        club: clubName(t.clubId),
                      })}
                    </small>
                  </span>
                  <span className="file-score">
                    <strong>{formatMoney(askingPrice(t, career), 1, locale)}</strong>
                    <small>{fillMessage(words.levelN, { n: t.ovr })}</small>
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!windowOpen(career)}
                    aria-label={fillMessage(words.talkTo, { name: t.name })}
                    onClick={() => onPick(t)}
                  >
                    {words.talk}
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            title={words.none}
            hint={words.noneHint}
            action={
              <Button type="button" variant="outline" onClick={() => setFilters(EVERYONE)}>
                {words.clear}
              </Button>
            }
          />
        )}

        {filters.page || data?.hasMore ? (
          <div className="flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={!filters.page}
              onClick={() => change({ page: filters.page - 1 })}
            >
              {words.previous}
            </Button>
            <span className="file-note">{fillMessage(words.page, { n: filters.page + 1 })}</span>
            <Button
              type="button"
              variant="outline"
              disabled={!data?.hasMore}
              onClick={() => change({ page: filters.page + 1 })}
            >
              {words.next}
            </Button>
          </div>
        ) : null}
      </div>
    </SectionCard>
  );
}
