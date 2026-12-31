import { useRealClub } from "@/components/game/record/club-real-world";
import { SectionCard } from "@/components/game/screen-parts";
import { fillMessage } from "@/i18n/feature-messages";
import { prematchMessages } from "@/i18n/prematch-messages";
import { useT } from "@/i18n/provider";

/** Real-world coach and injury list for a club, from imported match data. */
export function RealClubInfo({ name }: { name: string }) {
  const words = prematchMessages(useT().lang);
  const q = useRealClub(name);
  // Without a network the request waits in line, and the reader would wait with it.
  const failed = q.isError || q.fetchStatus === "paused";
  if (!q.data && (q.isLoading || failed))
    return (
      <p role="status" className="file-note">
        {failed
          ? fillMessage(words.realError, { name })
          : `${fillMessage(words.realWait, { name })}…`}
      </p>
    );
  const d = q.data;
  if (!d || (!d.coach && d.injuries.length === 0 && d.transfers.length === 0)) return null;
  return (
    <SectionCard title={fillMessage(words.real, { name })}>
      {d.coach ? (
        <p>
          {[
            fillMessage(words.coach, { name: d.coach.name }),
            d.coach.nationality,
            d.coach.age ? fillMessage(words.years, { n: d.coach.age }) : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}
      <h3 className="mt-3">{words.injuries}</h3>
      {d.injuries.length > 0 ? (
        <ul className="file-rows">
          {d.injuries.map((i) => (
            <li key={i.player}>
              <span className="min-w-0 flex-1">{i.player}</span>
              <span className="file-note">{i.reason || i.type}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="file-note">{words.noInjuries}</p>
      )}
      {d.transfers.length > 0 ? (
        <>
          <h3 className="mt-3">{words.moves}</h3>
          <ul className="file-rows">
            {d.transfers.map((t) => {
              const came = t.direction === "in";
              return (
                <li key={t.player + t.date}>
                  <span className="min-w-0 flex-1">
                    <strong>{t.player}</strong>
                    <small>
                      {t.other
                        ? fillMessage(came ? words.arrivedFrom : words.leftTo, { club: t.other })
                        : came
                          ? words.arrived
                          : words.left}
                    </small>
                  </span>
                  <span className="file-note">{new Date(t.date).getFullYear()}</span>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </SectionCard>
  );
}
