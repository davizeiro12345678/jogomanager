import { Link } from "@tanstack/react-router";

import { ArticleTable } from "@/components/article-parts";
import { useT } from "@/i18n/context";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { usePageMessages } from "@/i18n/page-messages";
import { leagueInsightsMessages, type LeagueInsightsWords } from "@/i18n/pages/league-insights";
import { countryIn } from "@/lib/league-countries";
import type { LeagueDigest } from "@/lib/real-football.functions";

type Tips = LeagueInsightsWords["tips"];
type Decimal = (n: number) => string;

const pct = (n: number) => `${Math.round(n)}%`;

/** Imported statistics provide context, not causal rules for the simulation. */
function managingAdvice(l: LeagueDigest, tips: Tips, decimal: Decimal) {
  const said: string[] = [];
  if (l.homeWinPct >= 46) said.push(fillMessage(tips.home, { n: pct(l.homeWinPct) }));
  else if (l.awayWinPct >= 32) said.push(fillMessage(tips.away, { n: pct(l.awayWinPct) }));
  if (l.drawPct >= 28) said.push(fillMessage(tips.draws, { n: pct(l.drawPct) }));
  if (l.goalsPerGame >= 2.9) said.push(fillMessage(tips.manyGoals, { n: decimal(l.goalsPerGame) }));
  else if (l.goalsPerGame <= 2.4)
    said.push(fillMessage(tips.fewGoals, { n: decimal(l.goalsPerGame) }));
  if (l.injuries >= 150) said.push(fillMessage(tips.injuries, { n: l.injuries }));
  if (!said.length)
    said.push(fillMessage(tips.plain, { home: pct(l.homeWinPct), draws: pct(l.drawPct) }));
  return said;
}

function scoutingAdvice(l: LeagueDigest, tips: Tips) {
  const said = [
    fillMessage(tips.defence, {
      team: l.bestDefense.team,
      n: l.bestDefense.against,
      played: l.bestDefense.played,
    }),
  ];
  if (l.overPerformer)
    said.push(
      fillMessage(l.overPerformer.goalsDiff >= 0 ? tips.above : tips.below, {
        team: l.overPerformer.team,
        rank: l.overPerformer.rank,
        diff: l.overPerformer.goalsDiff,
      }),
    );
  if (l.injuries >= 100) said.push(fillMessage(tips.fitness, { n: l.injuries }));
  return said;
}

export function LeagueDataInsights({
  leagues,
  mode,
}: {
  leagues: LeagueDigest[];
  mode: "gestao" | "scouting";
}) {
  const words = usePageMessages(leagueInsightsMessages);
  const language = featureMessageLanguage(useT().lang);
  if (!leagues.length) return null;
  const decimal: Decimal = (n) =>
    n.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const homeAvg = leagues.reduce((n, l) => n + l.homeWinPct, 0) / leagues.length;
  const goalsTop = [...leagues].sort((a, b) => b.goalsPerGame - a.goalsPerGame)[0]!;
  const goalsLow = [...leagues].sort((a, b) => a.goalsPerGame - b.goalsPerGame)[0]!;
  return (
    <section aria-labelledby={`dados-${mode}`}>
      <h2 id={`dados-${mode}`}>{mode === "gestao" ? words.managingTitle : words.scoutingTitle}</h2>
      <p>
        {fillMessage(mode === "gestao" ? words.managing : words.scouting, {
          n: leagues.length,
          home: pct(homeAvg),
          top: goalsTop.name,
          topGoals: decimal(goalsTop.goalsPerGame),
          low: goalsLow.name,
          lowGoals: decimal(goalsLow.goalsPerGame),
        })}
      </p>
      <ArticleTable
        caption={words.caption}
        head={words.head}
        rows={leagues.map((l) => [
          <Link
            key={l.slug}
            to="/tabelas/$slug"
            params={{ slug: l.slug }}
            className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline"
          >
            {l.name}
          </Link>,
          decimal(l.goalsPerGame),
          pct(l.homeWinPct),
          pct(l.drawPct),
          pct(l.awayWinPct),
          fillMessage(words.leader, { team: l.leader, gap: l.leaderGap }),
        ])}
      />
      <div className="article-grid">
        {leagues.map((l) => (
          <div key={l.slug}>
            <h3>{l.name}</h3>
            <p>
              {fillMessage(words.place, {
                country: countryIn(l.country, language),
                season: l.season,
              })}
            </p>
            <ul>
              {(mode === "gestao"
                ? managingAdvice(l, words.tips, decimal)
                : scoutingAdvice(l, words.tips)
              ).map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
