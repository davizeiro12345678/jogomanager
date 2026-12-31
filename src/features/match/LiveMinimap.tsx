// ============================================================================
//  LiveMinimap.tsx
//  Radar 2D interativo da partida: pontinhos dos 22 atletas + bola, lido direto
//  da vista mutável da simulação (sem estado React — redesenha num canvas a 12 fps).
//
//  O anel branco marca quem está com a bola; o lado com a posse ganha um brilho
//  na borda. Clique num atleta para focar ou no campo para espiar; M alterna.
// ============================================================================

import {
  memo,
  type MouseEvent as ReactMouseEvent,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Radar, RotateCcw } from "lucide-react";

import {
  MINIMAP_H,
  MINIMAP_PAD,
  MINIMAP_W,
  pickMinimapTarget,
  pitchToMinimapX,
  pitchToMinimapZ,
} from "@/features/match/minimap-interaction";
import { broadcastInterest } from "@/game/broadcast-interest";
import {
  getCameraInteraction,
  hasActivePitchPeek,
  hasActivePlayerFocus,
  isCameraInteractionUntouched,
  peekPitchLocation,
  resetCameraInteraction,
  subscribeCameraInteraction,
  toggleCameraPlayerFocus,
} from "@/game/camera-interaction";
import type { SimView } from "@/game/sim-contracts";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { useT } from "@/i18n/context";
import { fillMessage } from "@/i18n/feature-messages";
import { matchPanelMessages } from "@/i18n/match-panel-messages";

const W = MINIMAP_W;
const H = MINIMAP_H;
const PAD = MINIMAP_PAD;

function useLiveMinimapCanvas(view: SimView, on: boolean) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!on) return;
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let alive = true;
    let raf = 0;
    let last = -Infinity;
    const unsub = subscribeCameraInteraction(() => {
      last = -Infinity;
    });
    const px = (x: number) => pitchToMinimapX(x, W, PAD);
    const pz = (z: number) => pitchToMinimapZ(z, H, PAD);

    const draw = (t: number) => {
      if (alive) raf = requestAnimationFrame(draw);
      if (t - last < 84) return; // ~12 fps: radar não precisa de mais
      last = t;
      ctx.clearRect(0, 0, W, H);

      const interest = broadcastInterest(view);
      const interaction = getCameraInteraction();
      const now = Date.now();
      const activeFocusId = hasActivePlayerFocus(interaction, now)
        ? interaction.focusPlayerId
        : null;
      const hasPeek = hasActivePitchPeek(interaction, now);

      // gramado
      ctx.fillStyle = "rgba(10, 60, 32, 0.92)";
      ctx.fillRect(0, 0, W, H);

      // posse / momento nas laterais de ataque
      const possColor = view.possession === "home" ? view.home.primary : view.away.primary;
      ctx.fillStyle = possColor;
      ctx.globalAlpha = 0.12 + interest.excitement * 0.12;
      if (view.possession === "home") ctx.fillRect(W / 2, PAD, W / 2 - PAD, H - PAD * 2);
      else ctx.fillRect(PAD, PAD, W / 2 - PAD, H - PAD * 2);
      ctx.globalAlpha = 1;

      // zona de perigo na área atacada
      if (interest.danger > 0.48) {
        const goalX = interest.attackSide === "away" ? PAD : W - PAD;
        const dangerGlow = ctx.createRadialGradient(goalX, H / 2, 2, goalX, H / 2, 46);
        dangerGlow.addColorStop(0, `rgba(245, 158, 11, ${(interest.danger * 0.42).toFixed(2)})`);
        dangerGlow.addColorStop(1, "rgba(245, 158, 11, 0)");
        ctx.fillStyle = dangerGlow;
        ctx.fillRect(PAD, PAD, W - PAD * 2, H - PAD * 2);
      }

      // linhas táticas (terços do campo)
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 1;
      for (const thirdX of [-FIELD_X / 3, FIELD_X / 3]) {
        const tx = px(thirdX);
        ctx.beginPath();
        ctx.moveTo(tx, PAD);
        ctx.lineTo(tx, H - PAD);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(PAD, PAD, W - PAD * 2, H - PAD * 2);
      ctx.beginPath();
      ctx.moveTo(W / 2, PAD);
      ctx.lineTo(W / 2, H - PAD);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 14, 0, Math.PI * 2);
      ctx.stroke();
      // áreas
      const boxW = (16.5 / (FIELD_X * 2)) * (W - PAD * 2);
      const boxH = (40.3 / (FIELD_Z * 2)) * (H - PAD * 2);
      ctx.strokeRect(PAD, H / 2 - boxH / 2, boxW, boxH);
      ctx.strokeRect(W - PAD - boxW, H / 2 - boxH / 2, boxW, boxH);

      const hp = view.home.primary;
      const ap = view.away.primary;
      for (const p of view.players) {
        if (p.sentOff) continue;
        const x = px(p.x);
        const z = pz(p.z);
        ctx.beginPath();
        ctx.fillStyle = p.side === "home" ? hp : ap;
        ctx.arc(x, z, 3.1, 0, Math.PI * 2);
        ctx.fill();
        if (view.ball.holder === p.id) {
          ctx.beginPath();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.6;
          ctx.arc(x, z, 5.4, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (activeFocusId === p.id) {
          ctx.beginPath();
          ctx.strokeStyle = "#38bdf8";
          ctx.lineWidth = 1.8;
          ctx.arc(x, z, 7.2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (hasPeek && interaction.peekX !== null && interaction.peekZ !== null) {
        const kx = px(interaction.peekX);
        const kz = pz(interaction.peekZ);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(kx, kz, 6.5, 0, Math.PI * 2);
        ctx.moveTo(kx - 9, kz);
        ctx.lineTo(kx + 9, kz);
        ctx.moveTo(kx, kz - 9);
        ctx.lineTo(kx, kz + 9);
        ctx.stroke();
      }

      // rastro e bola com brilho
      const ball = view.visualBall ?? view.ball;
      const bx = px(ball.x);
      const bz = pz(ball.z);
      if (interest.speed > 4) {
        const tx = px(ball.x - ball.vx * 0.22);
        const tz = pz(ball.z - ball.vz * 0.22);
        ctx.strokeStyle =
          interest.shotPower > 0.45 ? "rgba(251,191,36,0.75)" : "rgba(255,255,255,0.45)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(tx, tz);
        ctx.lineTo(bx, bz);
        ctx.stroke();
      }
      const glow = ctx.createRadialGradient(bx, bz, 0, bx, bz, 8);
      glow.addColorStop(0, "rgba(255,255,255,0.95)");
      glow.addColorStop(0.45, "rgba(255,235,180,0.55)");
      glow.addColorStop(1, "rgba(255,235,180,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bx, bz, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(bx, bz, 2.4, 0, Math.PI * 2);
      ctx.fill();
    };
    draw(performance.now());
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      unsub();
    };
  }, [view, on]);
  return ref;
}

export const LiveMinimap = memo(function LiveMinimap({ view }: { view: SimView }) {
  const { lang } = useT();
  const words = matchPanelMessages(lang);
  const [on, setOn] = useState(true);
  const interaction = useSyncExternalStore(
    subscribeCameraInteraction,
    getCameraInteraction,
    getCameraInteraction,
  );
  const ref = useLiveMinimapCanvas(view, on);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) {
        return;
      }
      if (e.key === "m" || e.key === "M") setOn((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleCanvasClick = (event: ReactMouseEvent<HTMLCanvasElement>) => {
    const canvas = ref.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const cx = ((event.clientX - rect.left) / rect.width) * W;
    const cy = ((event.clientY - rect.top) / rect.height) * H;
    const picked = pickMinimapTarget(view.players, cx, cy, W, H, PAD);
    if (picked.kind === "player") {
      toggleCameraPlayerFocus(picked.player.id);
    } else {
      peekPitchLocation(picked.x, picked.z, 4500);
    }
  };

  const now = Date.now();
  const focusedPlayer = hasActivePlayerFocus(interaction, now)
    ? (view.players.find((player) => player.id === interaction.focusPlayerId) ?? null)
    : null;
  const hasPeek = hasActivePitchPeek(interaction, now);
  const hasOffset = !isCameraInteractionUntouched(interaction, now);

  return on ? (
    <div className="match-radar overflow-hidden rounded-xl border">
      <canvas
        ref={ref}
        width={W}
        height={H}
        onClick={handleCanvasClick}
        onDoubleClick={() => resetCameraInteraction()}
        title={words.radar}
        aria-label={words.radar}
        role="img"
        className="block cursor-crosshair"
      />
      {hasOffset ? (
        <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-info/15 px-3 py-1 text-xs text-info">
          <span className="truncate">
            {focusedPlayer
              ? fillMessage(words.following, {
                  n: focusedPlayer.number,
                  name: focusedPlayer.name,
                })
              : hasPeek
                ? words.peeking
                : words.adjusted}
          </span>
          <button
            type="button"
            onClick={() => resetCameraInteraction()}
            className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-xs text-white hover:bg-white/10"
          >
            <RotateCcw size={12} aria-hidden="true" /> {words.reset}
          </button>
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => setOn(false)}
        className="block min-h-11 w-full text-center text-xs text-white/75 hover:bg-white/10 hover:text-white"
      >
        {words.hideRadar}
      </button>
    </div>
  ) : (
    <button
      type="button"
      onClick={() => setOn(true)}
      aria-label={words.showRadar}
      className="match-radar grid h-11 w-11 place-items-center rounded-full border text-white/80 hover:text-white"
    >
      <Radar size={18} aria-hidden="true" />
    </button>
  );
});

export default LiveMinimap;
