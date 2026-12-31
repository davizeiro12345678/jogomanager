import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useT } from "@/i18n/provider";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import type { HomeWords } from "@/i18n/pages/home";
import { countryIn } from "@/lib/league-countries";
import type { LeagueDigest } from "@/lib/real-football.functions";

/** Real league leaders on the home page: fresh content for visitors and internal links for search. */
export function HomeLeaguePulse({
  leagues,
  words,
}: {
  leagues: LeagueDigest[];
  words: HomeWords["leagues"];
}) {
  const locale = featureMessageLanguage(useT().lang);
  if (!leagues.length) return null;
  return (
    <section className="home-section" aria-labelledby="home-pulse-title">
      <h2 id="home-pulse-title">{words.title}</h2>
      <ul className="home-leagues">
        {leagues.slice(0, 9).map((l) => (
          <li key={l.slug}>
            <Link to="/tabelas/$slug" params={{ slug: l.slug }}>
              <span>
                <small>
                  {l.name} · {countryIn(l.country, locale)}
                </small>
                <strong>{l.leader}</strong>
                <small>
                  {fillMessage(l.leaderGap === 0 ? words.level : words.ahead, {
                    gap: l.leaderGap,
                    goals: l.goalsPerGame.toLocaleString(locale, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  })}
                </small>
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <Link to="/tabelas" className="home-link">
        {words.all} <ChevronRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}
