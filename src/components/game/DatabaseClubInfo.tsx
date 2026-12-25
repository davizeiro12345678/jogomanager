import { useQuery } from "@tanstack/react-query";

import { SectionCard } from "@/components/game/screen-parts";
import { StatePanel } from "@/components/ui/content-state";
import { clubMessages } from "@/i18n/club-messages";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { getClubDatabaseProfile } from "@/lib/club-database.functions";

/** Today's players and results of the real club. Nothing to show, no card. */
export function DatabaseClubInfo({ clubId }: { clubId: string }) {
  const { lang } = useT();
  const words = clubMessages(lang);
  const locale = featureMessageLanguage(lang);
  const { data, isError, refetch } = useQuery({
    queryKey: ["club-database", clubId],
    queryFn: () => getClubDatabaseProfile({ data: { clubId } }),
    staleTime: 5 * 60_000,
  });
  if (isError)
    return (
      <StatePanel
        state={{
          kind: "error",
          title: words.realFailed,
          onRetry: () => void refetch(),
          retryLabel: words.retry,
        }}
      />
    );
  if (!data) return null;
  return (
    <>
      {data.matches.length ? (
        <SectionCard title={words.results}>
          <ul className="file-rows">
            {data.matches.map((match) => (
              <li key={match.source_id}>
                <span className="min-w-0 flex-1">
                  <strong>
                    {match.home_team_name} {match.home_score ?? "–"} × {match.away_score ?? "–"}{" "}
                    {match.away_team_name}
                  </strong>
                </span>
                <span className="file-note">
                  {match.starts_at
                    ? new Date(match.starts_at).toLocaleDateString(locale, { timeZone: "UTC" })
                    : ""}
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}
      {data.players.length ? (
        <SectionCard title={words.players}>
          <ul className="file-rows">
            {data.players.map((player) => (
              <li key={player.id}>
                {player.photo ? (
                  <img
                    src={player.photo}
                    width={32}
                    height={40}
                    className="h-10 w-8 object-contain"
                    loading="lazy"
                    decoding="async"
                    alt=""
                  />
                ) : null}
                <span className="min-w-0 flex-1">
                  <strong>{player.name}</strong>
                  <small>{[player.position, player.nationality].filter(Boolean).join(" · ")}</small>
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}
    </>
  );
}
