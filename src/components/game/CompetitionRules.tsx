import { ArrowRight, ExternalLink } from "lucide-react";
import { useState } from "react";

import { leagueCountry } from "@/components/game/league-label";
import { SectionCard } from "@/components/game/screen-parts";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import {
  calendarYear,
  CONTINENTAL_NAMES,
  countryRegulation,
  promotionRule,
  REGULATION_SOURCES,
} from "@/game/competition-regulations";
import { CLUBS, getLeague, LEAGUES } from "@/game/data/leagues";
import { pyramidTiers, REGIONAL_LINKS } from "@/game/pyramid";
import type { CareerState } from "@/game/types";
import { competitionMessages } from "@/i18n/competition-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { placeReason } from "@/i18n/league-table-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";
import "@/components/game/competition-interface.css";

/** One league for each country, to list the countries once. */
const COUNTRIES = [...new Map(LEAGUES.map((l) => [l.country, l])).values()];

function Source({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="file-card-link">
      {children} <ExternalLink size={16} aria-hidden="true" />
    </a>
  );
}

/** The rulebook, to consult: places, promotion and where the rules come from. */
export function CompetitionRules({ career }: { career: CareerState }) {
  const { lang } = useT();
  const words = competitionMessages(lang);
  const locale = featureMessageLanguage(lang);
  const [selected, setSelected] = useState(career.leagueId);
  const league = getLeague(selected);
  const year = calendarYear(career);
  const rules = countryRegulation(league.country, year);
  const own = league.id === career.leagueId;
  const tiers = pyramidTiers(league.id);
  const tier = tiers?.findIndex((ids) => ids.includes(league.id)) ?? -1;
  const regional = REGIONAL_LINKS[league.id];
  const up = tier > 0 ? promotionRule(tiers![tier - 1]![0]!, year) : null;
  const down =
    tiers && tier >= 0 && tier < tiers.length - 1 ? promotionRule(tiers[tier]![0]!, year) : null;
  const earned = (own ? (career.qualifications ?? []) : []).filter(
    (e) => e.clubId === career.clubId && e.season === career.season,
  );
  const ties = (own ? (career.competitionHistory?.at(-1)?.playoffs ?? []) : []).filter(
    (p) => p.home === career.clubId || p.away === career.clubId,
  );
  const source = regional?.source ?? up?.source ?? down?.source ?? rules.source;
  const continent = rules.confederation && CONTINENTAL_NAMES[rules.confederation];
  const path =
    league.country === "Brasil"
      ? [words.state, "Série D", "Série C", "Série B", "Série A", "Libertadores", words.world]
      : [
          ...(tiers?.map((ids) => getLeague(ids[0]!).name).reverse() ?? [league.name]),
          ...(continent ? [continent] : []),
          words.world,
        ];
  const ladder = regional
    ? [league.id === "x5686" ? words.paulista : words.regional]
    : tiers
      ? [
          up ? fillMessage(words.up, { direct: up.direct }) : words.top,
          up?.playoff
            ? fillMessage(words.upPlay, { playoff: up.playoff, candidates: up.candidates })
            : null,
          up?.againstUpper && words.upVersus,
          down
            ? league.id === "bra3" && year < 2028
              ? words.serieC
              : fillMessage(words.down, {
                  n: down.direct + (down.againstUpper ? 0 : down.playoff),
                })
            : words.bottom,
          down?.againstUpper && words.downVersus,
          own && career.pyramidSlots && words.custom,
        ]
      : [
          ["Estados Unidos", "Canadá", "Austrália", "México"].includes(league.country)
            ? words.closed
            : words.alone,
        ];

  return (
    <SectionCard title={words.rules}>
      <div className="file-stack file-pair">
        <Field label={words.country}>
          <NativeSelect
            value={COUNTRIES.find((l) => l.country === league.country)!.id}
            onChange={(event) => setSelected(event.target.value)}
          >
            {COUNTRIES.map((l) => [l.id, leagueCountry(l, locale)] as const)
              .sort(([, a], [, b]) => a.localeCompare(b, locale))
              .map(([id, name]) => (
                <option value={id} key={id}>
                  {name}
                </option>
              ))}
          </NativeSelect>
        </Field>
        <Field label={words.league}>
          <NativeSelect value={league.id} onChange={(event) => setSelected(event.target.value)}>
            {LEAGUES.filter((l) => l.country === league.country).map((l) => (
              <option value={l.id} key={l.id}>
                {l.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <p className="file-note mt-3">
        {fillMessage(words.catalog, {
          n: league.clubs.length,
          year: league.membershipSeason ?? words.oldBase,
        })}
      </p>
      <ol className="competition-path" aria-label={words.path}>
        {path.map((name, i) => (
          <li key={i}>
            {i ? <ArrowRight size={16} aria-hidden="true" /> : null}
            {name}
          </li>
        ))}
      </ol>

      {earned.length ? (
        <>
          <h3 className="mt-6">{words.earned}</h3>
          <ul className="file-rows">
            {earned.map((e) => (
              <li key={e.competitionId}>
                <strong className="flex-1">{e.name}</strong>
                <span className="file-note">
                  {words[e.phase]} · {placeReason(e.reason, lang)}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <div className="competition-folds">
        {ties.length ? (
          <details>
            <summary>{words.playoffs}</summary>
            {ties.map((p, i) => (
              <p key={i}>
                {fillMessage(words.tie, {
                  home: CLUBS[p.home]?.name ?? "—",
                  away: CLUBS[p.away]?.name ?? "—",
                  a: p.first.hg,
                  b: p.first.ag,
                  c: p.second.hg,
                  d: p.second.ag,
                  winner: CLUBS[p.winner]?.name ?? "—",
                })}{" "}
                {p.penalties ? words.tiePens : null}
              </p>
            ))}
          </details>
        ) : null}
        <details>
          <summary>{words.how}</summary>
          <h3>{regional ? words.entry : words.ladder}</h3>
          <p>{ladder.filter(Boolean).join(" ")}</p>
          <h3>{words.continent}</h3>
          <p>
            {continent
              ? rules.primary
                ? fillMessage(words.primary, { name: continent, n: rules.primary })
                : rules.confederation === "CONCACAF"
                  ? fillMessage(words.regionalPath, { name: continent })
                  : rules.secondary
                    ? null
                    : words.suspended
              : words.noContinent}{" "}
            {rules.secondary ? fillMessage(words.second, { n: rules.secondary }) : null}{" "}
            {continent ? words.quotas : null}
          </p>
          <h3>{words.toWorld}</h3>
          <p>{words.worldRule}</p>
        </details>
        <details>
          <summary>{words.sources}</summary>
          <p>
            {fillMessage(words.breakers, {
              list: rules.tieBreakers.map((c) => words[c]).join(", "),
            })}
          </p>
          <p>{words.adapted}</p>
          <div className="competition-sources">
            {league.membershipSource ? (
              <Source href={league.membershipSource}>{words.members}</Source>
            ) : null}
            {source ? <Source href={source}>{words.srcLeague}</Source> : null}
            {rules.source && rules.source !== source ? (
              <Source href={rules.source}>{words.srcContinent}</Source>
            ) : null}
            <Source href={REGULATION_SOURCES.world}>{words.srcWorld}</Source>
          </div>
        </details>
      </div>
    </SectionCard>
  );
}
