import { fpsCopy } from "@/i18n/fps-copy";
import type { Lang } from "@/i18n/locale-catalog";
import type { FpsSample } from "./fps-meter";

/** Texto pronto para o jogador copiar e enviar. */
export function fpsReport(
  s: FpsSample,
  extra: Record<string, string | number>,
  lang: Lang = "pt-BR",
): string {
  const copy = fpsCopy(lang);
  const lines = [
    `${copy.average}: ${s.avg}`,
    `${copy.current}: ${s.now}`,
    `${copy.worstSecond}: ${s.worst}`,
    `${copy.onePercentLow}: ${s.low1}`,
    `${copy.measuredTime}: ${s.seconds}s`,
  ];
  if (s.source) lines.push(s.source === "rendered" ? copy.renderedSource : copy.rafSource);
  if (s.phase) lines.push(`${copy.measuredPhase}: ${s.phase}`);
  if (s.quality) lines.push(`${copy.measuredPreset}: ${s.quality}`);
  if (s.camera) lines.push(`${copy.measuredCamera}: ${s.camera}`);
  if (s.measurementKey) lines.push(`${copy.measuredScenario}: ${s.measurementKey}`);
  if (s.frames !== undefined && s.windowMs !== undefined) {
    lines.push(`${copy.framesAndTime}: ${s.frames} / ${s.windowMs.toFixed(3)} ms`);
    lines.push(
      `${copy.preciseAverage}: ${s.windowMs > 0 ? ((s.frames * 1000) / s.windowMs).toFixed(3) : "0"}`,
    );
  }
  const diagnosticLines: [string, number | undefined, string][] = [
    [copy.pointOnePercentLow, s.low01, " FPS"],
    [copy.p50, s.p50FrameMs, " ms"],
    [copy.p95, s.p95FrameMs, " ms"],
    [copy.p99, s.p99FrameMs, " ms"],
    [copy.maxFrame, s.maxFrameMs, " ms"],
    [copy.over33, s.framesOver33Ms, ""],
    [copy.over50, s.framesOver50Ms, ""],
    [copy.over100, s.framesOver100Ms, ""],
    [copy.over250, s.framesOver250Ms, ""],
  ];
  for (const [label, value, unit] of diagnosticLines)
    if (value !== undefined) lines.push(`${label}: ${Number(value.toFixed(3))}${unit}`);
  for (const [k, v] of Object.entries(extra)) lines.push(`${k}: ${v}`);
  if (typeof navigator !== "undefined") {
    lines.push(`${copy.browser}: ${navigator.userAgent}`);
    const cores = navigator.hardwareConcurrency;
    if (cores) lines.push(`${copy.cores}: ${cores}`);
  }
  if (typeof window !== "undefined") {
    lines.push(
      `${copy.screen}: ${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio}`,
    );
  }
  return lines.join("\n");
}
