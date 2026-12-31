import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { broadcastInterest } from "@/game/broadcast-interest";
import {
  getCameraInteraction,
  hasActivePlayerFocus,
  isCameraInteractionUntouched,
  nudgeCameraOrbit,
  nudgeCameraZoom,
  resetCameraInteraction,
  subscribeCameraInteraction,
  toggleCameraPlayerFocus,
} from "@/game/camera-interaction";
import { GOAL_PRESENTATION_SECONDS } from "@/game/goal-choreography";
import type { SimView } from "@/game/sim-contracts";
import { broadcastMessages } from "@/i18n/broadcast-messages";
import { useT } from "@/i18n/context";

const TURN = 0.18;
const TILT = 0.1;
const STEP = 0.14;

const goalsOf = (sim: SimView) => sim.stats.home.goals + sim.stats.away.goals;

/** What the play is like now, read four times a second while the panel is open. */
function usePulse(sim?: SimView) {
  const [pulse, setPulse] = useState(() =>
    sim ? { ...broadcastInterest(sim), celebrating: false } : null,
  );
  useEffect(() => {
    if (!sim) return setPulse(null);
    let goals = goalsOf(sim);
    let celebratingUntil = 0;
    const read = () => {
      if (goalsOf(sim) !== goals) {
        goals = goalsOf(sim);
        celebratingUntil = Date.now() + GOAL_PRESENTATION_SECONDS * 1000;
      }
      setPulse({ ...broadcastInterest(sim), celebrating: Date.now() < celebratingUntil });
    };
    read();
    const id = window.setInterval(read, 250);
    return () => window.clearInterval(id);
  }, [sim]);
  return pulse;
}

function Meter({ label, value }: { label: string; value: number }) {
  const id = useId();
  const percent = `${Math.round(value * 100)}%`;
  return (
    <div className="text-sm">
      <p className="mb-1 flex justify-between gap-2">
        <span id={id} className="text-muted-foreground">
          {label}
        </span>
        <span className="tabular-nums">{percent}</span>
      </p>
      <Progress value={value} max={1} valueText={percent} aria-labelledby={id} />
    </div>
  );
}

export function BroadcastCameraControls({ sim }: { sim?: SimView | undefined }) {
  const { lang } = useT();
  const words = broadcastMessages(lang);
  const pulse = usePulse(sim);
  const interaction = useSyncExternalStore(
    subscribeCameraInteraction,
    getCameraInteraction,
    getCameraInteraction,
  );

  const now = Date.now();
  const followed = hasActivePlayerFocus(interaction, now) ? interaction.focusPlayerId : null;
  const holder = sim?.players.find((p) => p.id === sim.ball.holder);
  const others = (sim?.players ?? [])
    .filter((p) => !p.sentOff && p.id !== holder?.id && p.pos !== "GK")
    .slice(0, holder ? 3 : 4);
  const athletes = holder ? [holder, ...others] : others;
  const yaw = Math.round((interaction.orbitYaw * 180) / Math.PI);
  const zoom = Math.round(100 / interaction.zoomScale);

  const moves: [LucideIcon, string, () => void][] = [
    [ArrowLeft, words.left, () => nudgeCameraOrbit(TURN, 0)],
    [ArrowUp, words.up, () => nudgeCameraOrbit(0, TILT)],
    [ArrowDown, words.down, () => nudgeCameraOrbit(0, -TILT)],
    [ArrowRight, words.right, () => nudgeCameraOrbit(-TURN, 0)],
  ];

  return (
    <>
      {pulse ? (
        <section aria-label={words.pulse}>
          <h3 className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
            {words.pulse}
            <span className="font-normal text-muted-foreground">
              {pulse.celebrating
                ? words.goalDance
                : pulse.counter
                  ? words.counter
                  : words[`zone_${pulse.zone}`]}
            </span>
          </h3>
          <div className="mt-2 grid grid-cols-2 gap-4">
            <Meter label={words.danger} value={pulse.danger} />
            <Meter label={words.power} value={pulse.shotPower} />
          </div>
        </section>
      ) : null}

      <section aria-label={words.angle}>
        <h3 className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
          {words.angle}
          <span className="font-normal tabular-nums text-muted-foreground">
            {yaw === 0 ? words.centre : `${yaw > 0 ? "+" : ""}${yaw}°`} · {zoom}%
          </span>
        </h3>
        {/* Directions on the pitch, not of the text: the arrows keep their side. */}
        <div dir="ltr" className="mt-2 grid grid-cols-4 gap-2">
          {moves.map(([Icon, label, move]) => (
            <Button key={label} variant="outline" aria-label={label} onClick={move}>
              <Icon aria-hidden="true" />
            </Button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="outline" className="flex-1" onClick={() => nudgeCameraZoom(-STEP)}>
            <ZoomIn aria-hidden="true" /> {words.closer}
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => nudgeCameraZoom(STEP)}>
            <ZoomOut aria-hidden="true" /> {words.farther}
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            disabled={isCameraInteractionUntouched(interaction, now)}
            onClick={() => resetCameraInteraction()}
          >
            <RotateCcw aria-hidden="true" /> {words.reset}
          </Button>
        </div>
      </section>

      {athletes.length ? (
        <section aria-label={words.follow}>
          <h3 className="text-sm font-semibold">{words.follow}</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {athletes.map((player) => (
              <Button
                key={player.id}
                variant={followed === player.id ? "default" : "outline"}
                aria-pressed={followed === player.id}
                onClick={() => toggleCameraPlayerFocus(player.id)}
              >
                <span className="tabular-nums">{player.number}</span> {player.name.split(" ")[0]}
              </Button>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
