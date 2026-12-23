import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";

import { HudCard, HudChip } from "@/components/ui/hud";
import { CLUBS } from "@/game/data/leagues";
import { FORMATIONS, MENTALITIES, PRESSING, WIDTHS } from "@/game/formations";
import {
  ballOnPitch,
  blockMetrics,
  FEET,
  boardShape,
  boardView,
  passOptions,
  projectPoint,
  receiverTechnique,
  unprojectPoint,
  type BoardPhase,
  type BoardPoint,
  type BoardView,
  type PassLevel,
} from "@/game/tactics-board";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import type { CareerState, Player } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";

import { useElementWidth, useReducedMotion } from "./desk-hooks";
import { Segment } from "./desk-parts";

const PASS_LABEL: Record<PassLevel, string> = {
  easy: "Passe fácil",
  medium: "Passe médio",
  hard: "Passe difícil",
};

const DEPTHS = [
  { value: "back", label: "Saída", x: -34 },
  { value: "middle", label: "Meio", x: 0 },
  { value: "front", label: "Ataque", x: 34 },
] as const;

const FLANKS = [
  { value: "left", label: "Esquerda", z: -24 },
  { value: "centre", label: "Centro", z: 0 },
  { value: "right", label: "Direita", z: 24 },
] as const;

const nearest = <T extends { value: string }>(
  list: readonly T[],
  distance: (item: T) => number,
): T => list.reduce((best, item) => (distance(item) < distance(best) ? item : best));

/** Black or white, whichever reads on the club colour. */
function inkOn(hex: string): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!match) return "#ffffff";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(match[1]!.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.6 ? "#0b1410" : "#ffffff";
}

/** The pitch markings as projected polylines, cheap enough to redraw while tilting. */
function markings(view: BoardView): { turf: string; lines: string; bands: string } {
  const line = (points: BoardPoint[], close = false) =>
    points
      .map((point, index) => {
        const p = projectPoint(view, point);
        return `${index ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      })
      .join("") + (close ? "Z" : "");
  const box = (x0: number, x1: number, half: number) =>
    line(
      [
        { x: x0, z: -half },
        { x: x1, z: -half },
        { x: x1, z: half },
        { x: x0, z: half },
      ],
      true,
    );
  const arc = (cx: number, radius: number, from: number, to: number) =>
    line(
      Array.from({ length: 25 }, (_, i) => {
        const angle = from + ((to - from) * i) / 24;
        return { x: cx + Math.cos(angle) * radius, z: Math.sin(angle) * radius };
      }),
    );
  const half = Math.acos(5.5 / 9.15);
  const step = (FIELD_X * 2) / 10;
  return {
    turf: box(-FIELD_X - 2.5, FIELD_X + 2.5, FIELD_Z + 2.5),
    bands: Array.from({ length: 5 }, (_, i) =>
      box(-FIELD_X + step * 2 * i, -FIELD_X + step * (2 * i + 1), FIELD_Z),
    ).join(""),
    lines: [
      box(-FIELD_X, FIELD_X, FIELD_Z),
      line([
        { x: 0, z: -FIELD_Z },
        { x: 0, z: FIELD_Z },
      ]),
      arc(0, 9.15, 0, Math.PI * 2),
      ...[-1, 1].flatMap((end) => [
        box(end * FIELD_X, end * (FIELD_X - 16.5), 20.15),
        box(end * FIELD_X, end * (FIELD_X - 5.5), 9.15),
        box(end * FIELD_X, end * (FIELD_X + 1.8), 3.66),
        end < 0
          ? arc(-FIELD_X + 11, 9.15, -half, half)
          : arc(FIELD_X - 11, 9.15, Math.PI - half, Math.PI + half),
      ]),
    ].join(""),
  };
}

const surname = (player: Player) => player.name.split(" ").slice(-1)[0] ?? player.name;

export function TacticsBoard({ career }: { career: CareerState }) {
  const { update, saving, settling } = useCareer();
  // The page keeps showing the old plan until the new one is stored.
  const storing = settling !== null;
  const club = CLUBS[career.clubId]!;
  const slots = FORMATIONS[career.tactics.formation];
  const lineup = useMemo(
    () => slots.map((_, index) => career.players[career.lineup[index] ?? ""]),
    [career.lineup, career.players, slots],
  );
  const saved = useMemo(
    () => ({
      mentality: career.tactics.mentality,
      pressing: career.tactics.pressing,
      width: career.tactics.width,
    }),
    [career.tactics.mentality, career.tactics.pressing, career.tactics.width],
  );
  const [plan, setPlan] = useState(saved);
  useEffect(() => setPlan(saved), [saved]);
  const changed =
    plan.mentality !== saved.mentality ||
    plan.pressing !== saved.pressing ||
    plan.width !== saved.width;

  const [phase, setPhase] = useState<BoardPhase>("attack");
  const [ball, setBall] = useState<BoardPoint>({ x: -4, z: 0 });
  const [kept, setKept] = useState<number | undefined>();
  const [stand, setStand] = useState(true);
  const reduced = useReducedMotion();
  const [frame, width] = useElementWidth<HTMLDivElement>(720);
  const upright = width < 560;
  const height = upright ? Math.round(width * 1.3) : Math.round(width * 0.53);

  const { points, holder } = useMemo(
    () => boardShape(slots, plan, ball, phase, kept, lineup.map(Boolean)),
    [slots, plan, ball, phase, kept, lineup],
  );
  const metrics = useMemo(() => blockMetrics(slots, points), [slots, points]);
  const passing = useMemo(() => receiverTechnique(slots, lineup), [slots, lineup]);
  const options = useMemo(
    () => (phase === "attack" ? passOptions(points, holder, passing) : []),
    [phase, points, holder, passing],
  );

  const svg = useRef<SVGSVGElement>(null);
  const markers = useRef<(SVGGElement | null)[]>([]);
  const areas = useRef<(SVGPathElement | null)[]>([]);
  const lanes = useRef<(SVGLineElement | null)[]>([]);
  const ballMark = useRef<SVGGElement>(null);
  const turf = useRef<SVGPathElement>(null);
  const bands = useRef<SVGPathElement>(null);
  const lines = useRef<SVGPathElement>(null);
  const motion = useRef({
    now: new Float64Array(26),
    speed: new Float64Array(26),
    tilt: 1,
    frame: 0,
    last: 0,
    started: false,
    key: "",
  });
  const goal = useRef({ points, ball, options, holder, stand, width, height, upright, reduced });
  goal.current = { points, ball, options, holder, stand, width, height, upright, reduced };
  const view = useRef<BoardView>(boardView(width, height, 1, upright));

  /** Writes the current positions straight to the SVG; React never renders per frame. */
  const paint = useCallback(() => {
    const state = motion.current;
    const target = goal.current;
    const key = `${target.width}:${target.upright}:${state.tilt.toFixed(4)}`;
    if (key !== state.key) {
      state.key = key;
      view.current = boardView(target.width, target.height, state.tilt, target.upright);
      const drawn = markings(view.current);
      turf.current?.setAttribute("d", drawn.turf);
      bands.current?.setAttribute("d", drawn.bands);
      lines.current?.setAttribute("d", drawn.lines);
    }
    const at = (index: number) =>
      projectPoint(view.current, { x: state.now[index * 2]!, z: state.now[index * 2 + 1]! });
    target.points.forEach((_, index) => {
      const p = at(index);
      markers.current[index]?.setAttribute(
        "transform",
        `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) scale(${p.scale.toFixed(3)})`,
      );
      const area = areas.current[index];
      if (!area) return;
      const reach = Number(area.dataset["reach"]);
      let d = "";
      for (let i = 0; i < 18; i++) {
        const angle = (i / 18) * Math.PI * 2;
        const q = projectPoint(view.current, {
          x: state.now[index * 2]! + Math.cos(angle) * reach,
          z: state.now[index * 2 + 1]! + Math.sin(angle) * reach,
        });
        d += `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
      }
      area.setAttribute("d", `${d}Z`);
    });
    const ballAt = at(12);
    ballMark.current?.setAttribute(
      "transform",
      `translate(${ballAt.x.toFixed(2)} ${ballAt.y.toFixed(2)}) scale(${ballAt.scale.toFixed(3)})`,
    );
    lanes.current.forEach((lane, order) => {
      const option = target.options[order];
      if (!lane || !option || target.holder < 0) return;
      const from = at(target.holder);
      const to = at(option.index);
      lane.setAttribute("x1", from.x.toFixed(1));
      lane.setAttribute("y1", from.y.toFixed(1));
      lane.setAttribute("x2", to.x.toFixed(1));
      lane.setAttribute("y2", to.y.toFixed(1));
    });
  }, []);

  /** Runs only while something is still moving, then stops asking for frames. */
  const wake = useCallback(() => {
    const state = motion.current;
    const goalValue = (index: number) => {
      const target = goal.current;
      const point = index >= 24 ? target.ball : target.points[index >> 1];
      return point ? (index % 2 ? point.z : point.x) : 0;
    };
    if (!state.started || goal.current.reduced) {
      for (let i = 0; i < 26; i++) state.now[i] = goalValue(i);
      state.speed.fill(0);
      state.tilt = goal.current.stand ? 1 : 0;
      state.started = true;
      paint();
      return;
    }
    if (state.frame) return;
    state.last = performance.now();
    const step = (time: number) => {
      const dt = Math.min(0.034, Math.max(0.001, (time - state.last) / 1000));
      state.last = time;
      let moving = false;
      for (let i = 0; i < 26; i++) {
        const gap = goalValue(i) - state.now[i]!;
        // Critically damped: arrives without passing the spot. The ball is quicker.
        const stiffness = i >= 24 ? 300 : 62;
        const velocity =
          state.speed[i]! + (gap * stiffness - state.speed[i]! * 2 * Math.sqrt(stiffness)) * dt;
        state.speed[i] = velocity;
        state.now[i] = state.now[i]! + velocity * dt;
        if (Math.abs(gap) > 0.02 || Math.abs(velocity) > 0.05) moving = true;
      }
      const tilt = goal.current.stand ? 1 : 0;
      if (Math.abs(tilt - state.tilt) > 0.002) {
        state.tilt += (tilt - state.tilt) * (1 - Math.exp(-7 * dt));
        moving = true;
      } else state.tilt = tilt;
      paint();
      state.frame = moving ? requestAnimationFrame(step) : 0;
    };
    state.frame = requestAnimationFrame(step);
  }, [paint]);

  useLayoutEffect(() => {
    // A resize redraws at once; tactics and ball changes glide.
    paint();
    wake();
  }, [points, ball, options, stand, width, upright, paint, wake]);
  useEffect(() => {
    const state = motion.current;
    return () => {
      cancelAnimationFrame(state.frame);
      state.frame = 0;
    };
  }, []);

  const moveBall = (event: React.MouseEvent) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return;
    const x = ((event.clientX - box.left) / box.width) * width;
    const y = ((event.clientY - box.top) / box.height) * height;
    setBall(ballOnPitch(unprojectPoint(view.current, x, y)));
  };
  const passTo = (index: number) => {
    if (phase !== "attack" || index === holder || slots[index]?.pos === "GK") return;
    if (!lineup[index]) return;
    const spot = points[index];
    if (!spot) return;
    setKept(index);
    setBall(ballOnPitch({ x: spot.x + FEET, z: spot.z }));
  };
  // A pass replaces the list, and with it the button that had the focus.
  const refocus = useRef(false);
  const receivers = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    receivers.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [holder]);
  const depth = nearest(DEPTHS, (item) => Math.abs(item.x - ball.x));
  const flank = nearest(FLANKS, (item) => Math.abs(item.z - ball.z));
  const place = (x: number, z: number) => {
    setKept(undefined);
    setBall({ x, z });
  };

  const owner = holder >= 0 ? lineup[holder] : undefined;
  const ink = inkOn(club.primary);

  return (
    <HudCard
      title="Prancheta viva"
      tone="neutral"
      interactive={false}
      className="desk-board"
      badge={<HudChip>{career.tactics.formation}</HudChip>}
      action={
        <Link to="/tactics" className="text-[11px] font-bold uppercase text-tone">
          Escalação
        </Link>
      }
    >
      <p className="desk-lead">Arraste a bola e veja onde sua equipe costuma ficar na partida.</p>
      <div className="desk-board-grid">
        <div>
          <div ref={frame} className="desk-pitch">
            <svg
              ref={svg}
              viewBox={`0 0 ${width} ${height}`}
              width={width}
              height={height}
              // A tap, not a press: a finger landing here may only be scrolling.
              onClick={(event) => {
                if ((event.target as Element).closest("[data-player], .desk-ball")) return;
                setKept(undefined);
                moveBall(event);
              }}
              role="group"
              aria-label={`Campo com a formação ${career.tactics.formation}`}
            >
              <path ref={turf} className="desk-turf" />
              <path ref={bands} className="desk-bands" />
              <path ref={lines} className="desk-lines" />
              {lineup.map((player, index) => (
                <path
                  key={index}
                  ref={(node) => {
                    areas.current[index] = node;
                  }}
                  data-reach={(4.4 + (player?.pace ?? 60) * 0.045).toFixed(2)}
                  className="desk-area"
                />
              ))}
              {options.map((option, order) => (
                <line
                  key={order}
                  ref={(node) => {
                    lanes.current[order] = node;
                  }}
                  className="desk-lane"
                  data-level={option.level}
                />
              ))}
              {lineup.map((player, index) => {
                const slot = slots[index]!;
                const isHolder = index === holder;
                const listed = options.some((option) => option.index === index);
                const canPass = phase === "attack" && !isHolder && slot.pos !== "GK" && !!player;
                return (
                  <g
                    key={index}
                    ref={(node) => {
                      markers.current[index] = node;
                    }}
                    data-player
                    data-holder={isHolder || undefined}
                    data-empty={!player || undefined}
                    className="desk-player"
                    {...(canPass
                      ? {
                          role: "button",
                          tabIndex: 0,
                          "aria-label": `Passar para ${player?.name ?? slot.label}, ${slot.label}`,
                          onClick: () => passTo(index),
                          onKeyDown: (event: React.KeyboardEvent) => {
                            if (event.key !== "Enter" && event.key !== " ") return;
                            event.preventDefault();
                            passTo(index);
                          },
                        }
                      : isHolder
                        ? // Same element as before the pass, so the focus stays on it.
                          {
                            role: "img",
                            tabIndex: -1,
                            "aria-label": `Com a bola: ${player?.name ?? slot.label}`,
                          }
                        : { "aria-hidden": true })}
                  >
                    <circle r={24} className="desk-hit" />
                    <ellipse cy={9} rx={12} ry={5} className="desk-shadow" />
                    <circle
                      r={13.5}
                      style={{ fill: slot.pos === "GK" ? "var(--foreground)" : club.primary }}
                      className="desk-disc"
                    />
                    <text
                      dy="0.36em"
                      style={{ fill: slot.pos === "GK" ? "var(--background)" : ink }}
                      className="desk-number"
                    >
                      {player?.number ?? "–"}
                    </text>
                    {(listed || !upright) && (
                      <text y={26} className="desk-name">
                        {player ? surname(player) : slot.label}
                      </text>
                    )}
                  </g>
                );
              })}
              <g
                ref={ballMark}
                className="desk-ball"
                onPointerDown={(event) => {
                  event.stopPropagation();
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                  if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                  setKept(undefined);
                  moveBall(event);
                }}
                aria-hidden="true"
              >
                <circle r={30} className="desk-hit" />
                <circle r={10} className="desk-ball-ring" />
                <circle r={5.6} className="desk-ball-core" />
              </g>
            </svg>
          </div>
          <div className="desk-controls">
            <Segment
              label="Momento"
              value={phase}
              options={[
                { value: "attack", label: "Com a bola" },
                { value: "defend", label: "Sem a bola" },
              ]}
              onChange={(next) => {
                setKept(undefined);
                setPhase(next);
              }}
            />
            <Segment
              label="Bola na altura"
              value={depth.value}
              options={DEPTHS}
              onChange={(next) => place(DEPTHS.find((d) => d.value === next)!.x, ball.z)}
            />
            <Segment
              label="Lado do campo"
              value={flank.value}
              options={FLANKS}
              onChange={(next) => place(ball.x, FLANKS.find((f) => f.value === next)!.z)}
            />
            <Segment
              label="Visão"
              value={stand ? "stand" : "top"}
              options={[
                { value: "stand", label: "Arquibancada" },
                { value: "top", label: "De cima" },
              ]}
              onChange={(next) => setStand(next === "stand")}
            />
          </div>
        </div>

        <div className="desk-side">
          <dl className="desk-metrics">
            <div>
              <dt>Defesa a</dt>
              <dd>
                {metrics.line} m<small>do seu gol</small>
              </dd>
            </div>
            <div>
              <dt>Comprimento</dt>
              <dd>
                {metrics.depth} m<small>entre linhas</small>
              </dd>
            </div>
            <div>
              <dt>Largura</dt>
              <dd>
                {metrics.width} m<small>de 68 m</small>
              </dd>
            </div>
          </dl>
          <div className="desk-holder">
            {phase === "attack" ? (
              <>
                <p className="hud-label">Bola com</p>
                <p className="desk-holder-name" aria-live="polite">
                  {owner?.name ?? "Escale jogadores de linha"}
                  {owner && <span className="hud-num">{Math.round(owner.ovr)}</span>}
                </p>
                <ul ref={receivers}>
                  {options.map((option) => {
                    const mate = lineup[option.index];
                    return (
                      <li key={option.index}>
                        <button
                          type="button"
                          onClick={() => {
                            refocus.current = true;
                            passTo(option.index);
                          }}
                        >
                          <i data-level={option.level} aria-hidden="true" />
                          <span>
                            <strong>{mate?.name ?? slots[option.index]?.label}</strong>
                            <small>
                              {PASS_LABEL[option.level]} · {option.metres} m
                              {option.forward > 6 ? " para a frente" : ""}
                            </small>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <>
                <p className="hud-label">Sem a bola</p>
                <p className="desk-lead">
                  Quem está a menos de 18 m aperta a bola. Neste plano (
                  {PRESSING[plan.pressing]?.toLowerCase()}), a defesa espera a {metrics.line} m do
                  seu gol.
                </p>
              </>
            )}
          </div>
          <div className="desk-plan">
            <Segment
              label="Mentalidade"
              value={plan.mentality}
              options={MENTALITIES.map((label, value) => ({ value, label }))}
              onChange={(mentality) => setPlan((p) => ({ ...p, mentality }))}
              disabled={storing}
            />
            <Segment
              label="Marcação"
              value={plan.pressing}
              options={PRESSING.map((label, value) => ({ value, label }))}
              onChange={(pressing) => setPlan((p) => ({ ...p, pressing }))}
              disabled={storing}
            />
            <Segment
              label="Largura"
              value={plan.width}
              options={WIDTHS.map((label, value) => ({ value, label }))}
              onChange={(next) => setPlan((p) => ({ ...p, width: next }))}
              disabled={storing}
            />
          </div>
          <div className="desk-apply">
            <p role="status">
              {storing
                ? "Salvando o plano…"
                : !changed
                  ? "Este é o plano atual da equipe."
                  : saving
                    ? "A última alteração ainda está sendo enviada. Você poderá aplicar este plano em seguida."
                    : "Você está testando um plano. Ele só vale depois de aplicar."}
            </p>
            <div>
              <button
                type="button"
                className="career-secondary-button"
                disabled={!changed || storing}
                onClick={() => setPlan(saved)}
              >
                Desfazer
              </button>
              <button
                type="button"
                className="career-primary-button"
                disabled={!changed || storing || saving}
                onClick={() => update({ ...career, tactics: { ...career.tactics, ...plan } })}
              >
                Aplicar ao time
              </button>
            </div>
          </div>
        </div>
      </div>
    </HudCard>
  );
}
