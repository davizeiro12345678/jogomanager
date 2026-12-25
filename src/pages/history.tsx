import { Trophy } from "lucide-react";

import { ClubHeritagePanel, ClubHonoursPanel } from "@/components/game/ClubHeritagePanel";
import { Crest } from "@/components/game/Crest";
import { GameShell } from "@/components/game/GameShell";
import { DataTable, NoCareer, SectionCard } from "@/components/game/screen-kit";
import { CLUBS } from "@/game/data/leagues";
import { useCareer } from "@/hooks/useCareer";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { recordMessages } from "@/i18n/record-messages";
import "@/components/game/career-file.css";

/** What this coach has won and finished, then the club's own story. */
export function HistoryPage() {
  const { career, isLoading } = useCareer();
  const { lang } = useT();
  const words = recordMessages(lang);
  if (!career) return <NoCareer loading={isLoading} />;

  return (
    <GameShell career={career}>
      <div className="file-page" lang={featureMessageLanguage(lang)} dir="ltr">
        <header className="file-head">
          <h1>{words.history}</h1>
          <p>
            {fillMessage(words.historyHint, {
              titles: career.trophies.length,
              seasons: career.history.length,
            })}
          </p>
        </header>
        <div className="file-stack file-pair items-start">
          <SectionCard
            title={words.trophies}
            state={
              career.trophies.length
                ? undefined
                : {
                    kind: "empty",
                    title: words.noTrophies,
                    hint: words.noTrophiesHint,
                    icon: <Trophy />,
                  }
            }
          >
            <ul className="file-rows">
              {career.trophies.map((t) => (
                <li key={`${t.season}-${t.name}`}>
                  <Trophy size={24} aria-hidden="true" className="text-warning" />
                  <span>
                    <strong>{t.name}</strong>
                    <small>{fillMessage(words.season, { n: t.season })}</small>
                  </span>
                </li>
              ))}
            </ul>
          </SectionCard>
          <SectionCard title={words.seasons}>
            <DataTable
              label={words.seasons}
              fit="pin"
              state={
                career.history.length
                  ? undefined
                  : { kind: "empty", title: words.noSeasons, hint: words.noSeasonsHint }
              }
            >
              <thead>
                <tr>
                  {words.cols.split("|").map((col) => (
                    <th key={col} scope="col">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {career.history.map((h) => {
                  const champion = CLUBS[h.championId];
                  return (
                    <tr key={h.season}>
                      <th scope="row">{h.season}</th>
                      <td>{fillMessage(words.place, { n: h.position })}</td>
                      <td>{h.pts}</td>
                      <td>
                        {h.w}–{h.d}–{h.l}
                      </td>
                      <td>
                        {champion ? (
                          <span className="flex items-center gap-2">
                            <Crest club={champion} size={24} detail="simple" />
                            {champion.name}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </DataTable>
          </SectionCard>
          <ClubHeritagePanel clubId={career.clubId} />
          <ClubHonoursPanel clubId={career.clubId} />
        </div>
      </div>
    </GameShell>
  );
}
