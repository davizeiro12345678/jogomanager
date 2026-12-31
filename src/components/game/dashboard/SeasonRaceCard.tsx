import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { CLUBS } from "@/game/data/leagues";
import { seasonRace } from "@/game/season-race";
import type { CareerState } from "@/game/types";
import { deskMessages } from "@/i18n/desk-messages";
import { useT } from "@/i18n/provider";

import { SectionCard } from "../screen-parts";
import { useElementWidth } from "./desk-hooks";
import "./team-desk.css";

/** Table position round by round. Your club is the accent, everyone else is grey. */
export default function SeasonRaceCard({
  career,
  linked = false,
}: {
  career: CareerState;
  /** Adds the way to the full table, for pages that do not show it. */
  linked?: boolean;
}) {
  const text = deskMessages(useT().lang);
  const race = useMemo(() => seasonRace(career), [career]);
  const [frame, width] = useElementWidth<HTMLDivElement>(720);
  const [pickedRound, setPickedRound] = useState<number | null>(null);
  const [pickedRival, setPickedRival] = useState<string | null>(null);
  // What the mouse passes over is only a look; a press or the slider stays chosen.
  const [look, setLook] = useState<{ round: number; rival: string | null } | null>(null);
  const rival = look ? look.rival : pickedRival;
  const rounds = race.rounds;
  const total = race.clubs.length;
  const round = Math.min(look?.round ?? pickedRound ?? rounds, rounds);

  const height = Math.max(230, Math.min(340, Math.round(width * 0.42)));
  const left = 30;
  const right = 52;
  const top = 14;
  const bottom = 26;
  const x = (r: number) =>
    rounds < 2 ? left : left + ((r - 1) / (rounds - 1)) * (width - left - right);
  const y = (position: number) =>
    top + ((position - 1) / Math.max(1, total - 1)) * (height - top - bottom);

  const standing = useMemo(
    () =>
      race.clubs
        .map((entry) => ({
          clubId: entry.clubId,
          position: entry.positions[round - 1] ?? 0,
          points: entry.points[round - 1] ?? 0,
          before: entry.positions[round - 2],
        }))
        .filter((entry) => entry.position > 0)
        .sort((a, b) => a.position - b.position),
    [race, round],
  );
  const mine = standing.find((entry) => entry.clubId === career.clubId);
  // The leader and the clubs right around you: the ones this round matters for.
  const listed = standing.filter(
    (entry) =>
      entry.position === 1 ||
      entry.clubId === rival ||
      Math.abs(entry.position - (mine?.position ?? 1)) <= 2,
  );

  if (rounds < 2)
    return (
      <SectionCard title={text.race} className="desk-race">
        <p className="desk-lead">{text.raceSoon(career.objective)}</p>
      </SectionCard>
    );

  const path = (positions: number[]) =>
    positions.map((p, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)} ${y(p).toFixed(1)}`).join("");
  const drawn = [...race.clubs].sort(
    (a, b) =>
      Number(a.clubId === rival) - Number(b.clubId === rival) ||
      Number(a.clubId === career.clubId) - Number(b.clubId === career.clubId),
  );
  const point = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * width;
    const py = ((event.clientY - box.top) / box.height) * height;
    const r = Math.round(((px - left) / (width - left - right)) * (rounds - 1)) + 1;
    const next = Math.max(1, Math.min(rounds, r));
    const position = Math.round(((py - top) / (height - top - bottom)) * (total - 1)) + 1;
    const under = race.clubs.find((entry) => entry.positions[next - 1] === position);
    const near = under && under.clubId !== career.clubId ? under.clubId : null;
    if (event.type === "pointermove" && event.pointerType === "mouse") {
      setLook({ round: next, rival: near });
      return;
    }
    setPickedRound(next);
    setPickedRival(near);
  };
  const ticks = [1, career.objective, total].filter(
    (value, index, all) => all.indexOf(value) === index && value >= 1 && value <= total,
  );

  return (
    <SectionCard
      title={text.race}
      className="desk-race"
      action={
        linked && (
          <Link to="/league" className="file-card-link">
            {text.table}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )
      }
    >
      <div className="desk-race-grid">
        <div>
          <div ref={frame}>
            <svg
              viewBox={`0 0 ${width} ${height}`}
              width={width}
              height={height}
              className="desk-race-chart"
              onPointerMove={point}
              onPointerDown={point}
              onPointerLeave={() => setLook(null)}
              role="img"
              aria-label={text.raceChart(
                rounds,
                CLUBS[career.clubId]?.name ?? "",
                mine?.position ?? 0,
                round,
              )}
            >
              {ticks.map((value) => (
                <g key={value}>
                  <line
                    x1={left}
                    x2={width - right}
                    y1={y(value)}
                    y2={y(value)}
                    className="desk-race-rule"
                    data-goal={value === career.objective || undefined}
                  />
                  <text x={left - 8} y={y(value)} dy="0.35em" textAnchor="end">
                    {text.place(value)}
                  </text>
                </g>
              ))}
              {[1, rounds].map((value) => (
                <text
                  key={value}
                  x={x(value)}
                  y={height - 6}
                  textAnchor={value === 1 ? "start" : "end"}
                >
                  {text.round} {value}
                </text>
              ))}
              <line
                x1={x(round)}
                x2={x(round)}
                y1={top}
                y2={height - bottom}
                className="desk-race-cursor"
              />
              {drawn.map((entry) => {
                const own = entry.clubId === career.clubId;
                const picked = entry.clubId === rival;
                const last = entry.positions[rounds - 1] ?? total;
                const now = entry.positions[round - 1] ?? last;
                return (
                  <g
                    key={entry.clubId}
                    data-own={own || undefined}
                    data-picked={picked || undefined}
                  >
                    <path d={path(entry.positions)} className="desk-race-line" />
                    {(own || picked) && (
                      <>
                        <circle cx={x(round)} cy={y(now)} r={5} className="desk-race-dot" />
                        <text x={width - right + 8} y={y(last)} dy="0.35em" data-strong>
                          {CLUBS[entry.clubId]?.short}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
          <label className="desk-race-slider">
            <span>{text.round}</span>
            <input
              type="range"
              min={1}
              max={rounds}
              value={round}
              onChange={(event) => {
                // A mouse left over the chart must not hold the slider back.
                setLook(null);
                setPickedRound(Number(event.target.value));
              }}
              aria-valuetext={text.raceValue(round, mine?.position ?? 0, mine?.points ?? 0)}
            />
            <output className="hud-num">{round}</output>
          </label>
        </div>
        <table className="desk-race-table">
          <caption className="sr-only">
            {text.standing} {round}
          </caption>
          <thead>
            <tr>
              <th scope="col">{text.pos}</th>
              <th scope="col">{text.club}</th>
              <th scope="col">{text.pts}</th>
              <th scope="col">{text.change}</th>
            </tr>
          </thead>
          <tbody>
            {listed.map((entry) => {
              const change = entry.before === undefined ? 0 : entry.before - entry.position;
              return (
                <tr key={entry.clubId} data-own={entry.clubId === career.clubId || undefined}>
                  <td className="hud-num">{text.place(entry.position)}</td>
                  <th scope="row">{CLUBS[entry.clubId]?.name ?? entry.clubId}</th>
                  <td className="hud-num">{entry.points}</td>
                  <td className="hud-num">
                    {change > 0 ? `▲ ${change}` : change < 0 ? `▼ ${-change}` : "–"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}
