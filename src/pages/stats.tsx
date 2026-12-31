import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useState } from "react";

import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { GameShell } from "@/components/game/GameShell";
import { useKeptState } from "@/components/game/kept-state";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import {
  averageRatings,
  type Leader,
  type Rating,
  seasonLeaders,
} from "@/components/game/record/season-leaders";
import { clubMatches, tallyOf } from "@/components/game/record/season-matches";
import { DataTable, NoCareer, SectionCard } from "@/components/game/screen-kit";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { Progress } from "@/components/ui/progress";
import { formOf, potentialOf } from "@/game/events";
import { playerForDisplay } from "@/game/player-development";
import type { CareerState, Player, Position } from "@/game/types";
import { detectUnhappy } from "@/game/unhappy";
import { useCareer } from "@/hooks/useCareer";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import { AREAS, areaNames } from "@/i18n/attribute-messages";
import { featureMessageLanguage, fillMessage, fixedDecimals } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { recordMessages } from "@/i18n/record-messages";
import { seasonLeadersMessages } from "@/i18n/season-leaders-messages";
import "@/components/game/career-file.css";
import "@/components/game/record-pages.css";

type Ratings = ReadonlyMap<string, Rating>;
const POSITIONS = ["GK", "DF", "MF", "FW"] as const satisfies readonly Position[];

/** Two short tables instead of one that only fits a phone sideways. */
const VIEWS = {
  season: ["apps", "goals", "assists", "average"],
  profile: ["ovr", "potential", "form", "age"],
} as const;
type View = keyof typeof VIEWS;
type Column = (typeof VIEWS)[View][number];
const FIRST_SORT: Record<View, Column> = { season: "goals", profile: "ovr" };

const COLUMNS: Record<Column, (p: Player, ratings: Ratings) => number | null> = {
  apps: (p) => p.apps,
  goals: (p) => p.goals,
  assists: (p) => p.assists,
  average: (p, ratings) => ratings.get(p.id)?.average ?? null,
  ovr: (p) => p.ovr,
  potential: potentialOf,
  form: formOf,
  age: (p) => p.age,
};

/** Who is deciding, first; then the squad in numbers, and two players side by side. */
export function StatsPage() {
  const { career, isLoading } = useCareer();
  const { lang } = useT();
  if (!career) return <NoCareer loading={isLoading} />;
  const words = seasonLeadersMessages(lang);
  const matches = clubMatches(career).filter((m) => m.season === career.season);
  const { played, scored, conceded } = tallyOf(matches);
  const ratings = averageRatings(matches);
  // The same figures as the player's file, and the same complaints as the dressing room.
  const players = Object.values(career.players).map((player) => playerForDisplay(player, career));
  const leaders = seasonLeaders(players, ratings);

  return (
    <GameShell career={career}>
      <div className="file-page" lang={featureMessageLanguage(lang)} dir="ltr">
        <header className="file-head">
          <h1>{recordMessages(lang).stats}</h1>
          <p>
            {fillMessage(words.line, {
              season: career.season,
              p: played,
              a: scored,
              b: conceded,
            })}
          </p>
        </header>
        <div className="file-heading mt-0">
          <h2>{words.lead}</h2>
          <Link to={leaders.length ? "/history" : "/pre-jogo"} className="file-card-link">
            {leaders.length ? words.games : words.prematch}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        {leaders.length ? (
          <div className="file-ledger">
            {leaders.map((leader) => (
              <LeaderEntry key={leader.kind} leader={leader} />
            ))}
          </div>
        ) : (
          <p className="file-note mb-6">{words.none}</p>
        )}
        <SquadTable career={career} players={players} ratings={ratings} />
        <div className="mt-8">
          <Comparison players={players} />
        </div>
      </div>
    </GameShell>
  );
}

function LeaderEntry({ leader: { kind, player, value, next } }: { leader: Leader }) {
  const { lang } = useT();
  const words = seasonLeadersMessages(lang);
  const digits = kind === "rating" ? 1 : 0;
  // Compared as they are read: two players who show the same figure are level.
  const shown = (n: number) => Number(n.toFixed(digits));
  const ahead = next ? shown(shown(value) - shown(next.value)) : 0;
  return (
    <LedgerEntry
      label={words[kind]}
      value={fixedDecimals(value, digits, lang)}
      note={player.name}
      hint={
        !next
          ? words.alone
          : ahead > 0
            ? fillMessage(words.ahead, {
                n: fixedDecimals(ahead, digits, lang),
                name: next.player.name,
              })
            : fillMessage(words.level, { name: next.player.name })
      }
    />
  );
}

function SquadTable({
  career,
  players,
  ratings,
}: {
  career: CareerState;
  players: readonly Player[];
  ratings: Ratings;
}) {
  const { lang } = useT();
  const words = seasonLeadersMessages(lang);
  const record = recordMessages(lang);
  const codes = usePositionCodes();
  const [view, setView] = useKeptState<View>("stats", "season");
  const [position, setPosition] = useKeptState<Position | "ALL">("stats-position", "ALL");
  const [sort, setSort] = useKeptState<Column>("stats-sort", FIRST_SORT.season);
  const read = (p: Player, column: Column) => COLUMNS[column](p, ratings);
  const rows = players
    .filter((p) => position === "ALL" || p.pos === position)
    .sort((a, b) => (read(b, sort) ?? -1) - (read(a, sort) ?? -1) || b.ovr - a.ovr);
  const unhappy = new Set(detectUnhappy(career).map((complaint) => complaint.pid));
  const shorts = (view === "season" ? words.shorts : words.profileShorts).split("|");

  return (
    <>
      <div className="file-heading">
        <h2>{words.squad}</h2>
      </div>
      <div className="stats-choices">
        <ChoiceGroup
          compact
          label={words.view}
          value={view}
          onChange={(next) => {
            setView(next);
            setSort(FIRST_SORT[next]);
          }}
          options={[
            { value: "season", title: words.season },
            { value: "profile", title: words.profile },
          ]}
        />
        <ChoiceGroup
          compact
          label={words.position}
          value={position}
          onChange={setPosition}
          options={(["ALL", ...POSITIONS] as const).map((value) => ({
            value,
            title: words[value],
          }))}
        />
      </div>
      <DataTable label={words.table} fit="pin" className="stats-table">
        <thead>
          <tr>
            <th scope="col">{record.player}</th>
            {VIEWS[view].map((key, i) => {
              const name = key === "average" ? words.average : record[key];
              return (
                <th key={key} scope="col" aria-sort={sort === key ? "descending" : undefined}>
                  <button type="button" onClick={() => setSort(key)}>
                    {/* The whole name is always there to be heard; the phone draws the short one. */}
                    <span className="stats-name">{name}</span>
                    <span className="stats-short" aria-hidden="true">
                      {shorts[i]}
                    </span>
                    <ChevronDown size={16} aria-hidden="true" />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <th scope="row">
                <strong>{p.name}</strong> <span className="file-note">{codes[p.pos]}</span>
                {unhappy.has(p.id) ? (
                  <span className="file-tag tone-warn ms-2">{record.unhappy}</span>
                ) : null}
              </th>
              {VIEWS[view].map((key) => {
                const value = read(p, key);
                return (
                  <td key={key}>
                    {value === null ? (
                      <>
                        <span aria-hidden="true">–</span>
                        <span className="sr-only">{words.unrated}</span>
                      </>
                    ) : key === "average" ? (
                      fixedDecimals(value, 1, lang)
                    ) : (
                      Math.round(value)
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </DataTable>
    </>
  );
}

function Comparison({ players }: { players: readonly Player[] }) {
  const { lang } = useT();
  const words = seasonLeadersMessages(lang);
  const record = recordMessages(lang);
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const byName = [...players].sort((x, y) => x.name.localeCompare(y.name));
  const a = players.find((p) => p.id === first);
  const b = players.find((p) => p.id === second);
  const names = areaNames(featureMessageLanguage(lang));
  const ahead = (x: Player, y: Player) => AREAS.filter((area) => x[area] > y[area]).length;
  const option = (p: Player) => (
    <option key={p.id} value={p.id}>
      {p.name}
    </option>
  );
  const chooseFirst = (id: string) => {
    setFirst(id);
    // A goalkeeper beside a striker says nothing about either of them.
    if (b && (b.id === id || b.pos !== players.find((p) => p.id === id)?.pos)) setSecond("");
  };

  return (
    <SectionCard title={record.compare}>
      <p className="file-note mb-4">{words.why}</p>
      <div className="grid grid-cols-2 gap-4">
        <Field label={record.first}>
          <NativeSelect value={first} onChange={(e) => chooseFirst(e.target.value)}>
            <option value="">{record.pick}</option>
            {POSITIONS.map((pos) => (
              <optgroup key={pos} label={words[pos]}>
                {byName.filter((p) => p.pos === pos).map(option)}
              </optgroup>
            ))}
          </NativeSelect>
        </Field>
        <Field label={record.second} disabled={!a}>
          <NativeSelect value={second} onChange={(e) => setSecond(e.target.value)}>
            <option value="">{record.pick}</option>
            {byName.filter((p) => p.pos === a?.pos && p.id !== a.id).map(option)}
          </NativeSelect>
        </Field>
      </div>
      {a && b ? (
        <div role="status">
          <p className="mt-6 font-semibold">
            <Verdict a={a} b={b} x={ahead(a, b)} y={ahead(b, a)} />
          </p>
          <ul className="stats-duel">
            {AREAS.map((area, i) => {
              const label = `${names[i]!}. ${fillMessage(record.versus, {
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

/** The one who wins more areas is named first. */
function Verdict({ a, b, x, y }: { a: Player; b: Player; x: number; y: number }) {
  const words = seasonLeadersMessages(useT().lang);
  const n = AREAS.length;
  const level = n - x - y;
  const verdict = fillMessage(
    words.verdict,
    x >= y ? { a: a.name, x, n, b: b.name, y } : { a: b.name, x: y, n, b: a.name, y: x },
  );
  return level ? `${verdict} ${fillMessage(words.equal, { n: level })}` : verdict;
}
