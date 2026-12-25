import { useEffect, useState, useSyncExternalStore } from "react";
import { Crosshair, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { broadcastInterest, type BroadcastInterestSnapshot } from "@/game/broadcast-interest";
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
import { captureGoalFocus, goalChoreographyCue } from "@/game/goal-choreography";
import type { SimView } from "@/game/sim-contracts";

function readLiveTelemetry(sim?: SimView): {
  interest: BroadcastInterestSnapshot | null;
  goalPhase: string | null;
} {
  if (!sim) return { interest: null, goalPhase: null };
  const interest = broadcastInterest(sim);
  const totalGoals = sim.stats.home.goals + sim.stats.away.goals;
  const focus = totalGoals > 0 ? captureGoalFocus(sim, totalGoals) : null;
  const cue = focus ? goalChoreographyCue(0.95, focus) : null;
  return {
    interest,
    goalPhase: cue && cue.phase !== "idle" ? cue.phase : null,
  };
}

export function BroadcastCameraControls({ sim }: { sim?: SimView | undefined }) {
  const interaction = useSyncExternalStore(
    subscribeCameraInteraction,
    getCameraInteraction,
    getCameraInteraction,
  );
  const [telemetry, setTelemetry] = useState(() => readLiveTelemetry(sim));

  useEffect(() => {
    setTelemetry(readLiveTelemetry(sim));
    if (!sim) return;
    const id = window.setInterval(() => {
      setTelemetry(readLiveTelemetry(sim));
    }, 250);
    return () => window.clearInterval(id);
  }, [sim]);

  const now = Date.now();
  const hasOffset = !isCameraInteractionUntouched(interaction, now);
  const activeFocusId = hasActivePlayerFocus(interaction, now) ? interaction.focusPlayerId : null;
  const holder = sim?.players.find((p) => p.id === sim.ball.holder) ?? null;
  const featuredPlayers = sim
    ? [
        ...(holder ? [holder] : []),
        ...sim.players
          .filter((p) => !p.sentOff && p.id !== holder?.id && p.pos !== "GK")
          .slice(0, holder ? 3 : 4),
      ]
    : [];

  const dangerPct = Math.round((telemetry.interest?.danger ?? 0) * 100);
  const powerPct = Math.round((telemetry.interest?.shotPower ?? 0) * 100);
  const zoomPct = Math.round((1 / interaction.zoomScale) * 100);
  const yawDeg = Math.round((interaction.orbitYaw * 180) / Math.PI);

  return (
    <div className="mt-3 space-y-3 border-t border-foreground/10 pt-3">
      {telemetry.interest ? (
        <div className="rounded-md border border-foreground/10 bg-foreground/[.04] p-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-display uppercase tracking-[0.18em] text-foreground/60">
              Pulso da transmissão
            </span>
            <span className="rounded-full bg-primary/15 px-2 py-0.5 font-medium uppercase text-primary">
              {telemetry.goalPhase
                ? "Coreografia de gol"
                : telemetry.interest.counter
                  ? "Contra-ataque"
                  : telemetry.interest.zone}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-foreground/65">
            <div>
              <div className="flex justify-between">
                <span>Perigo</span>
                <span className="tabular-nums text-foreground">{dangerPct}%</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-foreground/10">
                <div
                  className="h-full rounded-full bg-amber-400 transition-transform duration-[var(--motion-enter,240ms)]"
                  style={{ transform: `translateX(${dangerPct - 100}%)` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between">
                <span>Intensidade</span>
                <span className="tabular-nums text-foreground">{powerPct}%</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-foreground/10">
                <div
                  className="h-full rounded-full bg-sky-400 transition-transform duration-[var(--motion-enter,240ms)]"
                  style={{ transform: `translateX(${powerPct - 100}%)` }}
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="font-display text-[11px] uppercase tracking-[0.2em] text-foreground/50">
            Órbita e zoom
          </p>
          <span className="text-[11px] tabular-nums text-foreground/60">
            {yawDeg === 0 ? "Centro" : `${yawDeg > 0 ? "+" : ""}${yawDeg}°`} · {zoomPct}%
          </span>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1">
          <Button
            variant="ghost"
            type="button"
            onClick={() => nudgeCameraOrbit(0.18, 0)}
            aria-label="Girar câmera para a esquerda"
            className="min-h-11 rounded-lg bg-foreground/[.06] text-xs hover:bg-foreground/15"
          >
            ←
          </Button>
          <Button
            variant="ghost"
            type="button"
            onClick={() => nudgeCameraOrbit(0, 0.1)}
            aria-label="Inclinar câmera para cima"
            className="min-h-11 rounded-lg bg-foreground/[.06] text-xs hover:bg-foreground/15"
          >
            ↑
          </Button>
          <Button
            variant="ghost"
            type="button"
            onClick={() => nudgeCameraOrbit(0, -0.1)}
            aria-label="Inclinar câmera para baixo"
            className="min-h-11 rounded-lg bg-foreground/[.06] text-xs hover:bg-foreground/15"
          >
            ↓
          </Button>
          <Button
            variant="ghost"
            type="button"
            onClick={() => nudgeCameraOrbit(-0.18, 0)}
            aria-label="Girar câmera para a direita"
            className="min-h-11 rounded-lg bg-foreground/[.06] text-xs hover:bg-foreground/15"
          >
            →
          </Button>
        </div>
        <div className="mt-1.5 grid grid-cols-3 gap-1">
          <Button
            variant="ghost"
            type="button"
            onClick={() => nudgeCameraZoom(-0.14)}
            aria-label="Aproximar câmera"
            className="min-h-11 gap-1 rounded-lg bg-foreground/[.06] text-[11px] hover:bg-foreground/15"
          >
            <ZoomIn size={13} aria-hidden="true" /> Zoom +
          </Button>
          <Button
            variant="ghost"
            type="button"
            onClick={() => nudgeCameraZoom(0.14)}
            aria-label="Afastar câmera"
            className="min-h-11 gap-1 rounded-lg bg-foreground/[.06] text-[11px] hover:bg-foreground/15"
          >
            <ZoomOut size={13} aria-hidden="true" /> Zoom −
          </Button>
          <Button
            variant="ghost"
            type="button"
            disabled={!hasOffset}
            onClick={() => resetCameraInteraction()}
            aria-label="Resetar ângulo da câmera"
            className="min-h-11 gap-1 rounded-lg bg-foreground/[.06] text-[11px] hover:bg-foreground/15"
          >
            <RotateCcw size={13} aria-hidden="true" /> Reset
          </Button>
        </div>
      </div>

      {featuredPlayers.length > 0 ? (
        <div>
          <p className="flex items-center gap-1.5 font-display text-[11px] uppercase tracking-[0.2em] text-foreground/50">
            <Crosshair size={11} aria-hidden="true" /> Foco no atleta
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {featuredPlayers.map((player) => {
              const locked = activeFocusId === player.id;
              return (
                <Button
                  variant="ghost"
                  key={player.id}
                  type="button"
                  aria-pressed={locked}
                  onClick={() => toggleCameraPlayerFocus(player.id)}
                  className={`min-h-11 rounded-full border px-2.5 text-[11px] ${
                    locked
                      ? "border-sky-400/70 bg-sky-500/20 text-sky-100"
                      : "border-foreground/10 bg-foreground/[.04] text-foreground/75 hover:bg-foreground/10"
                  }`}
                >
                  #{player.number} {player.name.split(" ")[0]}
                </Button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
