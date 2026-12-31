import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";

import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { Crest } from "@/components/game/Crest";
import { RangeField } from "@/components/game/RangeField";
import { SectionCard } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import { SkeletonRows } from "@/components/ui/content-state";
import { Field } from "@/components/ui/field";
import { toneClass } from "@/components/ui/hud-tone";
import { Input } from "@/components/ui/input";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney, formatWage } from "@/game/economy";
import { ownsRealPlayer } from "@/game/player-identity";
import { clubName, type RealTarget, toTarget } from "@/game/realMarket";
import type { CareerState, Position } from "@/game/types";
import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { marketCompareMessages } from "@/i18n/market-compare-messages";
import { marketMessages } from "@/i18n/market-messages";
import { useT } from "@/i18n/provider";
import { searchRealPlayers } from "@/lib/football.functions";
import { readTarget } from "./market-compare";
import { marketWish } from "./market-filters";
import { shortMoney } from "./money-week";

const EVERYONE = { q: "", pos: "ALL" as Position | "ALL", maxAge: 40, minOvr: 60, page: 0 };
const LEVELS = { min: 50, max: 92 };

/** The scouts may have asked for a position and a level on the way here. */
function firstFilters(): typeof EVERYONE {
  const wish = marketWish();
  if (wish?.kind !== "search") return EVERYONE;
  const minOvr = Math.max(LEVELS.min, Math.min(LEVELS.max, Math.round(wish.minOvr)));
  return { ...EVERYONE, pos: wish.pos, minOvr };
}

/** On a phone the sliders wait behind their summary, unless they are what was asked for. */
const slidersOpen = () =>
  marketWish()?.kind === "search" ||
  (typeof window !== "undefined" && window.matchMedia("(min-width: 48rem)").matches);

type Filters = typeof EVERYONE;
const sameSearch = (before: unknown, now: Filters) =>
  Boolean(before) &&
  JSON.stringify({ ...(before as Filters), page: 0 }) === JSON.stringify({ ...now, page: 0 });

/** Who can be signed, set against the squad and the cash. */
export function MarketSearch({
  career,
  opensIn,
  onPick,
}: {
  career: CareerState;
  /** While the window is shut: when talks open. Rows then have nothing to press. */
  opensIn: string | null;
  onPick: (target: RealTarget) => void;
}) {
  const { lang } = useT();
  const words = marketMessages(lang);
  const compare = marketCompareMessages(lang);
  const copy = careerScreenMessages(lang);
  const locale = featureMessageLanguage(lang);
  const search = useServerFn(searchRealPlayers);
  const [filters, setFilters] = useState(firstFilters);
  const [open] = useState(slidersOpen);
  const change = (next: Partial<typeof EVERYONE>) => setFilters({ ...filters, page: 0, ...next });
  const { data, isFetching, isError, isPaused, isPlaceholderData, refetch } = useQuery({
    queryKey: ["market", filters],
    // Turning a page keeps the last one in place: a list that empties takes the pressed button along.
    placeholderData: (shown, before) =>
      sameSearch(before?.queryKey[1], filters) ? shown : undefined,
    queryFn: () => search({ data: filters }),
    retry: 1,
    staleTime: 60_000,
  });
  // The page before, kept in place, cannot say what comes after the one asked for.
  const hasNext = Boolean(data?.hasMore && !isPlaceholderData);
  const rows = useMemo(() => {
    return (
      (data?.rows ?? [])
        .map(toTarget)
        // Someone signed before and sold since may come back: only who is here now is left out.
        .filter((t) => t.clubId !== career.clubId && !ownsRealPlayer(career, t))
        .map((target) => ({ target, reading: readTarget(career, target) }))
    );
  }, [data, career]);

  return (
    <SectionCard id="market-search" className="money-anchor" title={words.search}>
      <div className="file-stack">
        <ChoiceGroup
          compact
          label={words.pos}
          value={filters.pos}
          options={(["ALL", "GK", "DF", "MF", "FW"] as const).map((pos) => ({
            value: pos,
            title: pos === "ALL" ? words.every : words[pos.toLowerCase() as "gk"],
          }))}
          onChange={(pos) => change({ pos })}
        />
        <Field label={words.name} className="max-w-md">
          <Input type="search" value={filters.q} onChange={(e) => change({ q: e.target.value })} />
        </Field>
        <details className="file-more" open={open}>
          <summary>
            <span className="min-w-0 flex-1">
              <strong>{compare.more}</strong>
              <small>
                {fillMessage(compare.moreHint, { age: filters.maxAge, n: filters.minOvr })}
              </small>
            </span>
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <div className="grid gap-4 sm:grid-cols-2">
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
              {...LEVELS}
              onChange={(minOvr) => change({ minOvr })}
            />
          </div>
        </details>

        {opensIn ? <p className="font-semibold">{opensIn}</p> : null}

        {isFetching && !rows.length ? (
          <SkeletonRows rows={6} label={words.searching} />
        ) : (isError || isPaused) && (!data || isPlaceholderData) ? (
          <div role="alert" className="flex flex-wrap items-center gap-3">
            <p className="min-w-0 flex-1 basis-60 text-sm">
              <strong className="block">{copy.marketUnavailable}</strong>
              <span className="text-muted-foreground">{words.kept}</span>
            </p>
            <Button type="button" variant="outline" onClick={() => void refetch()}>
              {copy.tryAgain}
            </Button>
          </div>
        ) : rows.length ? (
          <>
            <p className="file-note">{compare.legend}</p>
            <ul className="file-rows">
              {rows.map(({ target, reading }) => {
                const club = CLUBS[target.clubId];
                const { rival, gain, missing } = reading;
                return (
                  <li key={target.id} className="money-row" data-level="">
                    {club ? <Crest club={club} size={32} detail="simple" /> : <span />}
                    <div>
                      <strong>{target.name}</strong>
                      <small>
                        {fillMessage(words.person, {
                          pos: words[target.pos.toLowerCase() as "gk"],
                          age: target.age,
                          club: clubName(target.clubId),
                        })}
                      </small>
                    </div>
                    <span className="file-score">
                      <strong>{target.ovr}</strong>
                      <small>{compare.level}</small>
                    </span>
                    <div className="money-facts">
                      <span>
                        {fillMessage(compare.asks, {
                          fee: formatMoney(reading.ask, 1, locale),
                          wage: formatWage(reading.wage, locale),
                        })}
                      </span>
                      <small>
                        {rival
                          ? fillMessage(
                              gain > 0 ? compare.gain : gain < 0 ? compare.loss : compare.same,
                              { n: Math.abs(gain), name: rival.name },
                            )
                          : compare.noRival}
                      </small>
                      <small className={`money-tone ${toneClass[missing > 0 ? "bad" : "good"]}`}>
                        {missing > 0
                          ? fillMessage(compare.missing, { gap: shortMoney(missing, locale) })
                          : compare.fits}
                      </small>
                    </div>
                    {opensIn ? null : (
                      <div className="money-actions">
                        <Button
                          type="button"
                          variant="outline"
                          aria-label={fillMessage(words.talkTo, { name: target.name })}
                          onClick={() => onPick(target)}
                        >
                          {words.talk}
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <div role="status" className="flex flex-wrap items-center gap-3">
            <p className="min-w-0 flex-1 basis-60 text-sm">
              <strong className="block">{words.none}</strong>
              <span className="text-muted-foreground">{words.noneHint}</span>
            </p>
            <Button type="button" variant="outline" onClick={() => setFilters(EVERYONE)}>
              {words.clear}
            </Button>
          </div>
        )}

        {filters.page || data?.hasMore ? (
          <div className="flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              className="aria-disabled:opacity-50"
              aria-disabled={!filters.page}
              onClick={() => filters.page && change({ page: filters.page - 1 })}
            >
              {words.previous}
            </Button>
            <span className="file-note">{fillMessage(words.page, { n: filters.page + 1 })}</span>
            <Button
              type="button"
              variant="outline"
              className="aria-disabled:opacity-50"
              loading={isFetching}
              aria-disabled={!hasNext}
              onClick={() => hasNext && change({ page: filters.page + 1 })}
            >
              {words.next}
            </Button>
          </div>
        ) : null}
      </div>
    </SectionCard>
  );
}
