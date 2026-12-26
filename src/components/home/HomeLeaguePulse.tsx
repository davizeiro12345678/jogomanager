import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import type { LeagueDigest } from "@/lib/real-football.functions";

/** Real league leaders on the home page: fresh content for visitors and internal links for search. */
export function HomeLeaguePulse({ leagues }: { leagues: LeagueDigest[] }) {
  if (!leagues.length) return null;
  return (
    <section className="home-section" aria-labelledby="home-pulse-title">
      <h2 id="home-pulse-title">Escolha um líder ou assuma a reconstrução.</h2>
      <ul className="home-leagues">
        {leagues.slice(0, 9).map((l) => (
          <li key={l.slug}>
            <Link to="/tabelas/$slug" params={{ slug: l.slug }}>
              <span>
                <small>
                  {l.name} · {l.country}
                </small>
                <strong>{l.leader}</strong>
                <small>
                  {l.leaderGap === 0 ? "Empate na ponta" : `${l.leaderGap} pts de vantagem`} ·{" "}
                  {l.goalsPerGame.toFixed(2).replace(".", ",")} gols/jogo
                </small>
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <Link to="/tabelas" className="home-link">
        Ver todas as tabelas <ChevronRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}
