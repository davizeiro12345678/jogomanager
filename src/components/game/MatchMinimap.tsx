// ============================================================================
//  MatchMinimap.tsx
//  Fallback 2D leve (quando o 3D falha) e wrapper lazy para o radar ao vivo.
// ============================================================================

import { lazy, memo, Suspense, useEffect, useRef } from "react";

import type { SimView } from "@/game/sim-contracts";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { useT } from "@/i18n/context";
import { graphicsRecoveryMessages } from "@/i18n/graphics-recovery-messages";

const W = 232;
const H = 152;
const PAD = 10;

const LiveMinimap = lazy(() => import("@/features/match/LiveMinimap"));

function useFallbackPitch(view: SimView, paused = false) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = -Infinity;
    const px = (x: number) => PAD + ((x + FIELD_X) / (FIELD_X * 2)) * (W - PAD * 2);
    const pz = (z: number) => PAD + ((z + FIELD_Z) / (FIELD_Z * 2)) * (H - PAD * 2);

    const draw = (t: number) => {
      if (!paused) raf = requestAnimationFrame(draw);
      if (t - last < 84) return;
      last = t;
      ctx.clearRect(0, 0, W, H);

      // gramado
      ctx.fillStyle = "rgba(10, 60, 32, 0.92)";
      ctx.fillRect(0, 0, W, H);

      // posse nas laterais de ataque
      const possColor = view.possession === "home" ? view.home.primary : view.away.primary;
      ctx.fillStyle = possColor;
      ctx.globalAlpha = 0.14;
      if (view.possession === "home") ctx.fillRect(W / 2, PAD, W / 2 - PAD, H - PAD * 2);
      else ctx.fillRect(PAD, PAD, W / 2 - PAD, H - PAD * 2);
      ctx.globalAlpha = 1;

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
      }

      const ball = view.visualBall ?? view.ball;
      const bx = px(ball.x);
      const bz = pz(ball.z);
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
    if (!paused) raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [view, paused]);
  return ref;
}

export function MatchPitchFallback({
  view,
  paused,
  onRetry,
}: {
  view: SimView;
  paused: boolean;
  onRetry: () => void;
}) {
  const { lang } = useT();
  const copy = graphicsRecoveryMessages(lang);
  const pitch = useFallbackPitch(view, paused);
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#0a1420] px-4 text-center text-white">
      <p role="status" className="text-sm text-white/85">
        {copy.followIn2D}
      </p>
      <canvas
        ref={pitch}
        width={W}
        height={H}
        aria-label={copy.pitch}
        role="img"
        className="h-auto max-h-[43dvh] w-full max-w-[24rem] rounded-lg border border-white/15 object-contain"
      />
      <button
        type="button"
        className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
        onClick={onRetry}
      >
        {copy.retry3D}
      </button>
    </div>
  );
}

export const MatchMinimap = memo(function MatchMinimap({ view }: { view: SimView }) {
  return (
    <div className="pointer-events-auto absolute bottom-4 right-3 z-20 hidden md:block">
      <Suspense fallback={null}>
        <LiveMinimap view={view} />
      </Suspense>
    </div>
  );
});
