import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { GameShell } from "@/components/game/GameShell";
import { MatchResult } from "@/components/game/MatchResult";
import { DataTable, NoCareer, SectionCard } from "@/components/game/screen-kit";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
import { formOf, potentialOf } from "@/game/events";
import { playerForDisplay } from "@/game/player-development";
import type { CareerState, Player } from "@/game/types";
import { detectUnhappy } from "@/game/unhappy";
import { useCareer } from "@/hooks/useCareer";
import { AREAS, areaNames } from "@/i18n/attribute-messages";
import { featureMessageLanguage, fillMessage, fixedDecimals } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { recordMessages } from "@/i18n/record-messages";
import "@/components/game/career-file.css";
import "@/components/game/record-pages.css";

const COLUMNS = {
  goals: (p: Player) => p.goals,
  assists: (p: Player) => p.assists,
  apps: (p: Player) => p.apps,
  ovr: (p: Player) => p.ovr,
  potential: potentialOf,
  form: formOf,
  age: (p: Player) => p.age,
};
type Column = keyof typeof COLUMNS;
const KEYS = Object.keys(COLUMNS) as Column[];

/** Who is delivering, first; then two players side by side, and each match. */
export function StatsPage() {
  const { career, isLoading } = useCareer();
  const { lang } = useT();
  const words = recordMessages(lang);
  const [sort, setSort] = useState<Column>("goals");
  if (!career) return <NoCareer loading={isLoading} />;
  const value = COLUMNS[sort];
  // The same figures as the player's file, and the same complaints as the dressing room.
  const players = Object.values(career.players)
    .map((player) => playerForDisplay(player, career))
    .sort((a, b) => value(b) - value(a));
  const unhappy = new Set(detectUnhappy(career).map((complaint) => complaint.pid));

  return (
    <GameShell career={career}>
      <div className="file-page" lang={featureMessageLanguage(lang)} dir="ltr">
        <header className="file-head">
          <h1>{words.stats}</h1>
          <p>{words.statsHint}</p>
        </header>
        <DataTable label={words.players} fit="pin" className="stats-table">
          <thead>
            <tr>
              <th scope="col">{words.player}</th>
              {KEYS.map((key) => (
                <th key={key} scope="col" aria-sort={sort === key ? "descending" : undefined}>
                  <button type="button" onClick={() => setSort(key)}>
                    {words[key]}
                    <ChevronDown size={16} aria-hidden="true" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.id}>
                <th scope="row">
                  <strong>{p.name}</strong> <span className="file-note">{p.pos}</span>
                  {unhappy.has(p.id) ? (
                    <span className="file-tag tone-warn ms-2">{words.unhappy}</span>
                  ) : null}
                </th>
                {KEYS.map((key) => (
                  <td key={key}>{Math.round(COLUMNS[key](p))}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </DataTable>
        <div className="file-stack file-pair mt-8 items-start">
          <Comparison players={players} />
          <MatchByMatch career={career} />
        </div>
      </div>
    </GameShell>
  );
}

function Comparison({ players }: { players: Player[] }) {
  const { lang } = useT();
  const words = recordMessages(lang);
  const [ids, setIds] = useState(["", ""]);
  const [a, b] = ids.map((id) => players.find((p) => p.id === id));
  const names = areaNames(featureMessageLanguage(lang));

  return (
    <SectionCard title={words.compare}>
      <div className="grid grid-cols-2 gap-4">
        {[words.first, words.second].map((label, side) => (
          <Field key={label} label={label}>
            <NativeSelect
              value={ids[side]}
              onChange={(e) => setIds(ids.map((id, i) => (i === side ? e.target.value : id)))}
            >
              <option value="">{words.pick}</option>
              {players.map((p) =>
                p.id === ids[1 - side] ? null : (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ),
              )}
            </NativeSelect>
          </Field>
        ))}
      </div>
      {a && b ? (
        <div role="status">
          <ul className="stats-duel">
            {AREAS.map((area, i) => {
              const label = `${names[i]!}. ${fillMessage(words.versus, {
                a: a.name,
                x: a[area],
                b: b.name,
                y: b[area],
              })}`;
              return (
                <li key={area}>
                  <strong data-ahead={a[area] > b[area] || undefined}>{a[area]}</strong>
                  <span>
                    {names[i]}
                    <span className="stats-duel-bars" aria-hidden="true">
                      <Progress value={a[area]} aria-label={label} />
                      <Progress value={b[area]} aria-label={label} />
                    </span>
                  </span>
                  <strong data-ahead={b[area] > a[area] || undefined}>{b[area]}</strong>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </SectionCard>
  );
}

function MatchByMatch({ career }: { career: CareerState }) {
  const { lang } = useT();
  const words = recordMessages(lang);
  const log = (career.matchLog ?? []).slice(0, 20);
  const amount = (n: number, one: string, many: string) =>
    n ? (n === 1 ? one : fillMessage(many, { n })) : null;

  return (
    <SectionCard
      title={words.matches}
      state={
        log.length
          ? undefined
          : { kind: "empty", title: words.noMatches, hint: words.noMatchesHint }
      }
    >
      <div className="file-folds">
        {log.map((m, i) => {
          const scorers = m.players.filter((p) => p.goals > 0 || p.assists > 0);
          return (
            <details key={`${m.season}-${m.round}-${i}`} name="match">
              <summary>
                <MatchResult match={m} now={career.season} />
                <ChevronDown size={18} aria-hidden="true" />
              </summary>
              {scorers.length ? (
                <ul className="file-note">
                  {scorers.map((p) => (
                    <li key={p.pid}>
                      {[
                        career.players[p.pid]?.name ?? "—",
                        amount(p.goals, words.goalOne, words.goalMany),
                        amount(p.assists, words.assistOne, words.assistMany),
                        fillMessage(words.rating, { n: fixedDecimals(p.rating, 1, lang) }),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="file-note">{words.nobody}</p>
              )}
            </details>
          );
        })}
      </div>
    </SectionCard>
  );
}
