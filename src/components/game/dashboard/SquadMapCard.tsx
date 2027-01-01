import { useMemo, useRef, useState } from "react";

import { formatMoney, formatWage } from "@/game/economy";
import { roleGroupOf } from "@/game/player-model";
import { spreadMarks, squadMap, squadNeighbour } from "@/game/squad-map";
import type { Player } from "@/game/types";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import { deskMessages } from "@/i18n/desk-messages";
import { useT } from "@/i18n/provider";

import { SectionCard } from "../screen-parts";
import { useElementWidth } from "./desk-hooks";
import { Segment } from "./desk-parts";
import "./team-desk.css";

const SECTORS = ["ALL", "GK", "DF", "MF", "FW"] as const;

/** The squad as a map of age and level; the stem shows how far a player can grow. */
export default function SquadMapCard({
  players,
  starters,
  onOpen,
}: {
  players: Player[];
  starters: readonly string[];
  onOpen: (player: Player) => void;
}) {
  const { lang } = useT();
  const codes = usePositionCodes();
  const text = deskMessages(lang);
  const map = useMemo(() => squadMap(players), [players]);
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const [sector, setSector] = useState<(typeof SECTORS)[number]>("ALL");
  const [picked, setPicked] = useState<string | null>(null);
  // Once chosen he stays: the way from the chart to his card crosses other players.
  const [kept, setKept] = useState(false);
  const [frame, width] = useElementWidth<HTMLDivElement>(720);
  const marks = useRef(new Map<string, SVGGElement>());

  const promising = [...map.points].sort(
    (a, b) => b.potential - b.ovr - (a.potential - a.ovr) || a.age - b.age,
  )[0];
  const active = picked && byId.has(picked) ? picked : (promising?.id ?? "");
  const player = byId.get(active);
  const point = map.points.find((p) => p.id === active);

  const compact = width < 520;
  const height = compact ? 380 : Math.min(420, Math.round(width * 0.5));
  const radius = compact ? 10 : 13;
  const left = 34;
  const right = 14;
  const top = 18;
  const bottom = 34;
  const [age0, age1] = map.ages;
  const [low, high] = map.levels;
  const x = (age: number) => left + ((age - age0) / (age1 - age0)) * (width - left - right);
  const y = (level: number) => top + ((high - level) / (high - low)) * (height - top - bottom);
  const levels = [
    Math.ceil(low / 5) * 5,
    Math.round((low + high) / 10) * 5,
    Math.floor(high / 5) * 5,
  ].filter((v, i, all) => all.indexOf(v) === i);
  const ages = [18, 21, 24, 27, 30, 33].filter((v) => v > age0 && v < age1);

  const spots = spreadMarks(
    map.points.map((p) => ({ id: p.id, x: x(p.age), y: y(p.ovr) })),
    radius * 2 + 2,
    [left + radius, width - right],
  );
  // The picked player is drawn last, on top of whoever stands close.
  const drawn = [...map.points].sort((a, b) => Number(a.id === active) - Number(b.id === active));

  return (
    <SectionCard title={text.squad} className="desk-squad">
      <p className="desk-lead">{text.squadLead}</p>
      <div className="desk-controls">
        <Segment
          label={text.sector}
          value={sector}
          options={SECTORS.map((value, index) => ({ value, label: text.sectors[index]! }))}
          onChange={setSector}
        />
      </div>
      <div className="desk-race-grid mt-4">
        <div ref={frame}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            width={width}
            height={height}
            className="desk-race-chart"
            role="group"
            aria-label={text.squadChart}
          >
            {levels.map((level) => (
              <g key={level}>
                <line
                  x1={left}
                  x2={width - right}
                  y1={y(level)}
                  y2={y(level)}
                  className="desk-race-rule"
                />
                <text x={left - 8} y={y(level)} dy="0.35em" textAnchor="end">
                  {level}
                </text>
              </g>
            ))}
            {ages.map((age) => (
              <text key={age} x={x(age)} y={height - 14} textAnchor="middle">
                {age}
              </text>
            ))}
            <text x={left} y={11}>
              {text.level}
            </text>
            <text x={width - right} y={height - 1} textAnchor="end">
              {text.age}
            </text>
            {drawn.map((entry) => {
              const person = byId.get(entry.id)!;
              const cx = spots.get(entry.id)!.x;
              const quiet = sector !== "ALL" && roleGroupOf(person.pos) !== sector;
              return (
                <g
                  key={entry.id}
                  ref={(node) => {
                    if (node) marks.current.set(entry.id, node);
                    else marks.current.delete(entry.id);
                  }}
                  role="button"
                  tabIndex={entry.id === active ? 0 : -1}
                  aria-pressed={entry.id === active}
                  aria-label={`${person.name}, ${codes[person.pos]}, ${text.person(entry.age, entry.ovr, entry.potential)}`}
                  className="desk-person"
                  data-active={entry.id === active || undefined}
                  data-starter={starters.includes(entry.id) || undefined}
                  data-quiet={quiet || undefined}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse" && !quiet && !kept) setPicked(entry.id);
                  }}
                  onClick={() => {
                    // Pressed again, he lets the mouse look around.
                    setKept(!(kept && entry.id === active));
                    setPicked(entry.id);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onOpen(person);
                      return;
                    }
                    const next = squadNeighbour(map.points, entry.id, event.key);
                    if (!next) return;
                    event.preventDefault();
                    setPicked(next);
                    marks.current.get(next)?.focus();
                  }}
                >
                  {entry.potential > entry.ovr && (
                    <path
                      d={`M${cx} ${y(entry.ovr)}V${y(entry.potential)}M${cx - 4} ${y(entry.potential)}h8`}
                      className="desk-stem"
                    />
                  )}
                  <circle cx={cx} cy={y(entry.ovr)} r={radius + 5} className="desk-hit" />
                  <circle cx={cx} cy={y(entry.ovr)} r={radius} className="desk-person-disc" />
                  <text x={cx} y={y(entry.ovr)} dy="0.36em" textAnchor="middle">
                    {person.number}
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="desk-key">
            <span data-starter /> {text.starter} <span /> {text.reserve}
          </p>
        </div>
        {player && point && (
          <div className="desk-person-card">
            <p className="desk-holder-name">
              {player.name}
              <span className="hud-num">{point.ovr}</span>
            </p>
            <p className="desk-lead">
              {codes[player.pos]} · {text.years(point.age)} ·{" "}
              {point.potential > point.ovr ? text.canReach(point.potential) : text.atPeak}
            </p>
            <dl>
              <div>
                <dt>{text.value}</dt>
                <dd>{formatMoney(player.value, 1, lang)}</dd>
              </div>
              <div>
                <dt>{text.wage}</dt>
                <dd>{formatWage(player.wage, lang)}</dd>
              </div>
              <div>
                <dt>{text.contract}</dt>
                <dd>
                  {player.contractYears === undefined
                    ? text.unknown
                    : text.years(player.contractYears)}
                </dd>
              </div>
              <div>
                <dt>{text.condition}</dt>
                <dd>{Math.round(player.condition)}%</dd>
              </div>
            </dl>
            <button
              type="button"
              className="career-secondary-button"
              onClick={() => onOpen(player)}
            >
              {text.openProfile}
            </button>
          </div>
        )}
      </div>
    </SectionCard>
  );
}
