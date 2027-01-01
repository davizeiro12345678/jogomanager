import { ArrowRight, ExternalLink } from "lucide-react";
import { useState } from "react";

import { SectionCard } from "@/components/game/screen-parts";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { formatFor } from "@/game/competition-format";
import {
  calendarYear,
  CONTINENTAL_NAMES,
  countryRegulation,
  REGULATION_SOURCES,
  SECONDARY_NAMES,
} from "@/game/competition-regulations";
import { promotionRule } from "@/game/promotion-rules";
import { CLUBS, getLeague, LEAGUES } from "@/game/data/leagues";
import { pyramidTiers, REGIONAL_LINKS } from "@/game/pyramid";
import type { CareerState, League } from "@/game/types";
import { competitionMessages } from "@/i18n/competition-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { placeReason } from "@/i18n/league-table-messages";
import type { Lang } from "@/i18n/locale-identifiers";
import { useT } from "@/i18n/provider";
import { leagueCountry } from "@/lib/league-options";
import "@/components/game/career-file.css";
import "@/components/game/competition-interface.css";

/**
 * The top division of each country, which is the first one listed. Built when
 * the screen draws: custom and catalogue leagues join LEAGUES after this module
 * has loaded. The key is the name on the screen, because the catalogue calls
 * "England" the country the game calls "Inglaterra".
 */
function topDivisions(open: League, lang: Lang): Map<string, League> {
  const top = new Map<string, League>();
  for (const l of [...LEAGUES, open]) {
    const country = leagueCountry(l, lang);
    if (!top.has(country)) top.set(country, l);
  }
  return top;
}

function Source({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="file-card-link">
      {children} <ExternalLink size={16} aria-hidden="true" />
    </a>
  );
}

/** The rulebook, to consult: places, promotion and where the rules come from. */
export function CompetitionRules({
  career,
  bare = false,
}: {
  career: CareerState;
  /** Inside something that already has the title and the edges of a card. */
  bare?: boolean;
}) {
  const { lang } = useT();
  const words = competitionMessages(lang);
  const locale = featureMessageLanguage(lang);
  const [selected, setSelected] = useState(career.leagueId);
  const league = getLeague(selected);
  const year = calendarYear(career);
  const rules = countryRegulation(league.country, year);
  const country = leagueCountry(league, lang);
  const countries = topDivisions(league, lang);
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
  const { confederation } = rules;
  const continent = confederation && CONTINENTAL_NAMES[confederation];
  const places = confederation
    ? (
        [
          [continent, rules.primary],
          [SECONDARY_NAMES[confederation], rules.secondary],
        ] as const
      ).flatMap(([name, n]) => (name && n ? [fillMessage(words.places, { name, n })] : []))
    : [];
  // Without direct places, only CONCACAF has another way in: the regional cups.
  const toContinent = !confederation
    ? [words.noContinent]
    : places.length || confederation === "CONCACAF"
      ? [...places, words[confederation], words.quotas]
      : [words.suspended];
  const path =
    league.country === "Brasil"
      ? [words.state, "Série D", "Série C", "Série B", "Série A", "Libertadores", words.world]
      : [
          ...(tiers?.map((ids) => getLeague(ids[0]!).name).reverse() ?? [league.name]),
          ...(continent ? [continent] : []),
          words.world,
        ];
  const ladder = regional
    ? [
        league.id === "x5686"
          ? words.paulista
          : fillMessage(words.regional, { slots: regional.slots, cup: regional.cupSlots }),
      ]
    : formatFor(league.id)
      ? [words.serieD]
      : tiers
        ? [
            up ? fillMessage(words.up, { direct: up.direct }) : words.top,
            up?.playoff
              ? fillMessage(words.upPlay, { playoff: up.playoff, candidates: up.candidates })
              : null,
            up?.againstUpper && words.upVersus,
            down
              ? league.id === "bra3"
                ? year < 2028
                  ? words.serieC
                  : words.serieCGroups
                : fillMessage(words.down, {
                    n: down.direct + (down.againstUpper ? 0 : down.playoff),
                  })
              : words.bottom,
            down?.againstUpper && words.downVersus,
            (up?.adapted || down?.adapted) && words.adaptedAccess,
            own && career.pyramidSlots && words.custom,
          ]
        : [
            ["Estados Unidos", "Canadá", "Austrália", "México"].includes(league.country)
              ? words.closed
              : words.alone,
          ];

  const inside = (
    <>
      <div className="file-stack file-pair">
        <Field label={words.country}>
          <NativeSelect
            value={country}
            onChange={(event) => setSelected(countries.get(event.target.value)?.id ?? league.id)}
          >
            {[...countries.keys()]
              .sort((a, b) => a.localeCompare(b, locale))
              .map((name) => (
                <option value={name} key={name}>
                  {name}
                </option>
              ))}
          </NativeSelect>
        </Field>
        <Field label={words.league}>
          <NativeSelect value={league.id} onChange={(event) => setSelected(event.target.value)}>
            {LEAGUES.filter((l) => leagueCountry(l, lang) === country).map((l) => (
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
                  {[words[e.phase], placeReason(e.reason, lang)].filter(Boolean).join(" · ")}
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
          <p>{toContinent.join(" ")}</p>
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
    </>
  );
  return bare ? inside : <SectionCard title={words.rules}>{inside}</SectionCard>;
}
