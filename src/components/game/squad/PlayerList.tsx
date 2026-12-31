import { ArrowDown, ArrowUp } from "lucide-react";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";

import { useKeptState } from "@/components/game/kept-state";
import { DataTable } from "@/components/game/screen-kit";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { toneClass, toneFor } from "@/components/ui/hud-tone";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { swapStarter } from "@/game/career-desk";
import { searchKey } from "@/game/club-discovery";
import { formatMoney, formatWage } from "@/game/economy";
import type { CareerState, Player } from "@/game/types";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import { fillMessage } from "@/i18n/feature-messages";
import type { SquadMessages } from "@/i18n/squad-messages";
import { openInsteadOfChoosing } from "./open-list";

/** Rows a narrow page shows at first; the same number is in squad-page.css. */
const SHOWN = 8;

type SortKey = "ovr" | "age" | "value" | "goals" | "condition";
type Sector = "ALL" | "GK" | "DF" | "MF" | "FW";

function Status({ player, words }: { player: Player; words: SquadMessages }) {
  const tags: { key: string; tone: "tone-bad" | "tone-warn"; text: string }[] = [];
  if (player.injuryWeeks > 0)
    tags.push({
      key: "injured",
      tone: "tone-bad",
      text: fillMessage(words.injured, { n: player.injuryWeeks }),
    });
  if (player.suspended) tags.push({ key: "suspended", tone: "tone-bad", text: words.suspended });
  if (player.yellows > 0)
    tags.push({
      key: "yellow",
      tone: "tone-warn",
      text: fillMessage(player.yellows === 1 ? words.yellowOne : words.yellowMany, {
        n: player.yellows,
      }),
    });
  return tags.map((tag) => (
    <span key={tag.key} className={`file-tag ${tag.tone}`}>
      {tag.text}
    </span>
  ));
}

/** Every player once. On a phone each row becomes a card with the same data. */
export function PlayerList({
  career,
  players,
  update,
  locked,
  onOpen,
  locale,
  words,
}: {
  career: CareerState;
  players: Player[];
  /** Returns false when the career could not take the change. */
  update: (next: CareerState) => boolean;
  /** A save is on its way, and another change would be refused. */
  locked: boolean;
  onOpen: (player: Player) => void;
  /** The language of `words`, for the figures beside them. */
  locale: string;
  words: SquadMessages;
}) {
  const codes = usePositionCodes();
  const [query, setQuery] = useState("");
  const [sector, setSector] = useKeptState<Sector>("squad", "ALL");
  const [sortKey, setSortKey] = useKeptState<SortKey>("squad-sort", "ovr");
  const [direction, setDirection] = useKeptState<1 | -1>("squad-order", -1);
  const [expanded, setExpanded] = useState(false);
  const body = useRef<HTMLTableSectionElement>(null);
  /** Pressing the button removes it: focus goes on to the first new name. */
  const showEveryone = () => {
    flushSync(() => setExpanded(true));
    body.current?.rows[SHOWN]?.querySelector("button")?.focus();
  };

  const starters = new Set(career.lineup);
  const lineup = career.lineup
    .map((id) => career.players[id])
    .filter((player) => player !== undefined);
  const wanted = searchKey(query);
  const rows = players
    .filter((p) => sector === "ALL" || p.pos === sector)
    .filter((p) => !wanted || searchKey(p.name).includes(wanted))
    .sort(
      (a, b) =>
        Number(starters.has(b.id)) - Number(starters.has(a.id)) ||
        (a[sortKey] - b[sortKey]) * direction,
    );
  const sortLabels: Record<SortKey, string> = {
    ovr: words.colOvr,
    age: words.colAge,
    value: words.colValue,
    goals: words.colGoals,
    condition: words.colCondition,
  };
  const sectorLabel = (id: Exclude<Sector, "ALL">, name: string) =>
    fillMessage(words.sectorCount, {
      sector: name,
      n: players.filter((p) => p.pos === id).length,
    });
  const clear = () => {
    setQuery("");
    setSector("ALL");
  };
  const cell = (label: string, value: ReactNode, className = "") => (
    <td data-label={label} className={className}>
      {value}
    </td>
  );

  return (
    <section aria-labelledby="players-title">
      <div className="file-heading">
        <h2 id="players-title">{words.players}</h2>
        <p role="status" className="squad-count">
          {fillMessage(words.playersCount, { n: rows.length, total: players.length })}
        </p>
      </div>
      <div className="squad-filters">
        <Field label={words.search} className="squad-filter-search">
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </Field>
        <Field label={words.sector}>
          <NativeSelect value={sector} onChange={(e) => setSector(e.target.value as Sector)}>
            <option value="ALL">{words.all}</option>
            <option value="GK">{sectorLabel("GK", words.gk)}</option>
            <option value="DF">{sectorLabel("DF", words.df)}</option>
            <option value="MF">{sectorLabel("MF", words.mf)}</option>
            <option value="FW">{sectorLabel("FW", words.fw)}</option>
          </NativeSelect>
        </Field>
        <div className="squad-sort">
          <Field label={words.sort}>
            <NativeSelect value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)}>
              {(Object.keys(sortLabels) as SortKey[]).map((key) => (
                <option key={key} value={key}>
                  {sortLabels[key]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={direction === 1 ? words.ascending : words.descending}
            onClick={() => setDirection(direction === 1 ? -1 : 1)}
          >
            {direction === 1 ? <ArrowUp aria-hidden="true" /> : <ArrowDown aria-hidden="true" />}
          </Button>
        </div>
      </div>
      <DataTable
        label={words.players}
        className="file-table squad-table"
        state={
          rows.length
            ? undefined
            : {
                kind: "empty",
                title: words.noMatch,
                action: (
                  <Button type="button" variant="outline" onClick={clear}>
                    {words.clearFilters}
                  </Button>
                ),
              }
        }
      >
        <thead>
          <tr>
            <th scope="col">{words.colPlayer}</th>
            <th scope="col">{words.colPos}</th>
            <th scope="col">{words.colOvr}</th>
            <th scope="col">{words.colCondition}</th>
            <th scope="col">{words.colAge}</th>
            <th scope="col">{words.colGoals}</th>
            <th scope="col">{words.colValue}</th>
            <th scope="col">{words.colWage}</th>
            <th scope="col">{words.colAction}</th>
          </tr>
        </thead>
        <tbody ref={body} data-short={(!expanded && !wanted && sector === "ALL") || undefined}>
          {rows.map((player) => {
            const starting = starters.has(player.id);
            const unavailable = player.injuryWeeks > 0 || player.suspended;
            const condition = Math.round(player.condition);
            return (
              <tr key={player.id} data-starting={starting || undefined}>
                <th scope="row">
                  <span className="squad-number">{player.number}</span>
                  {player.photo ? (
                    <img src={player.photo} alt="" loading="lazy" width={32} height={32} />
                  ) : null}
                  <span className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpen(player)}
                      aria-label={fillMessage(words.openSheet, { name: player.name })}
                    >
                      {player.name}
                    </button>
                    <Status player={player} words={words} />
                  </span>
                </th>
                {cell(words.colPos, codes[player.pos])}
                {cell(words.colOvr, Math.round(player.ovr), "squad-level")}
                {cell(
                  words.colCondition,
                  <span
                    className={`squad-condition ${toneClass[toneFor(condition, { good: 80, warn: 60 })]}`}
                  >
                    <span className="hud-bar" aria-hidden="true">
                      <span
                        className="hud-bar-fill block"
                        style={{ "--value": condition / 100 } as CSSProperties}
                      />
                    </span>
                    {condition}%
                  </span>,
                )}
                {cell(words.colAge, player.age)}
                {cell(words.colGoals, player.goals)}
                {cell(words.colValue, formatMoney(player.value, 1, locale))}
                {cell(words.colWage, formatWage(player.wage, locale))}
                <td className="squad-action">
                  {starting ? (
                    <span className="file-tag tone-good">{words.starter}</span>
                  ) : unavailable ? (
                    <span aria-hidden="true">—</span>
                  ) : (
                    <NativeSelect
                      aria-label={fillMessage(words.replaceLabel, { name: player.name })}
                      value=""
                      disabled={locked}
                      onKeyDown={openInsteadOfChoosing}
                      onChange={(e) => {
                        const { value } = e.target;
                        // The list goes away with the swap; his name stays.
                        const name = e.target.closest("tr")?.querySelector("button");
                        if (value && update(swapStarter(career, value, player.id))) name?.focus();
                      }}
                    >
                      <option value="">{words.replace}</option>
                      {lineup.map((starter) => (
                        <option key={starter.id} value={starter.id}>
                          {starter.name}
                        </option>
                      ))}
                    </NativeSelect>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </DataTable>
      {!expanded && !wanted && sector === "ALL" ? (
        <Button type="button" variant="outline" className="squad-show-all" onClick={showEveryone}>
          {fillMessage(words.showPlayers, { n: rows.length })}
        </Button>
      ) : null}
    </section>
  );
}
