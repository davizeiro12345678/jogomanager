/**
 * Detecção de capacidade do aparelho para escolher o nível gráfico
 * automaticamente (celular/tablet entram em qualidade menor).
 */
export type QualityLevel = "baixa" | "media" | "alta";

export function isCoarsePointer() {
  if (typeof matchMedia === "undefined") return false;
  return matchMedia("(pointer: coarse)").matches;
}

/** The game's own setting, already combined with the system one by the
 * accessibility provider. Missing until that provider has mounted. */
function chosenMotion(): string | undefined {
  return typeof document === "undefined" ? undefined : document.documentElement.dataset["motion"];
}

export function prefersReducedMotion() {
  const chosen = chosenMotion();
  if (chosen) return chosen === "reduced";
  if (typeof matchMedia === "undefined") return false;
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Follow OS/accessibility changes while a cinematic stays open. */
export function watchReducedMotion(onChange: (reduced: boolean) => void): () => void {
  const stops: (() => void)[] = [];
  if (typeof document !== "undefined" && typeof MutationObserver !== "undefined") {
    const observer = new MutationObserver(() => onChange(prefersReducedMotion()));
    observer.observe(document.documentElement, { attributeFilter: ["data-motion"] });
    stops.push(() => observer.disconnect());
  }
  if (typeof matchMedia !== "undefined") {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const change = (event: MediaQueryListEvent) => {
      // With a game setting in place, the attribute observer reports the result.
      if (!chosenMotion()) onChange(event.matches);
    };
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", change);
      stops.push(() => query.removeEventListener("change", change));
    } else {
      query.addListener(change);
      stops.push(() => query.removeListener(change));
    }
  }
  return () => stops.forEach((stop) => stop());
}

/** A video chip that shares the processor's memory and power. Browsers on
 * Windows draw on it even in a laptop with a strong card beside it, and ignore
 * `powerPreference`. Intel Arc and numbered Radeon RX cards are separate cards. */
export function isIntegratedRenderer(renderer: string): boolean {
  const name = renderer.toLowerCase();
  if (/\barc\b|radeon(\(tm\))? (rx|pro)|geforce|nvidia|quadro|apple/.test(name)) return false;
  return (
    /intel.*(iris|uhd|\bhd\b|graphics)/.test(name) ||
    /radeon(\(tm\))?( vega \d+)?( \d+m)? graphics|swiftshader|basic render|llvmpipe/.test(name)
  );
}

let integrated: boolean | null = null;

/** Asked once per page: a throwaway context costs a few milliseconds. Phones
 * have their own presets and never pay for it. */
export function hasIntegratedGpu(): boolean {
  if (integrated !== null) return integrated;
  if (typeof document === "undefined" || isCoarsePointer()) return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    const name = gl && gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    integrated = typeof name === "string" && isIntegratedRenderer(name);
  } catch {
    integrated = false;
  }
  return integrated;
}

/** The highest preset the game may pick by itself. Alta models every seat and
 * supporter: on an Iris Xe it ran at 26 FPS where Média holds 78. */
export function automaticCeiling(): QualityLevel {
  return hasIntegratedGpu() ? "media" : "alta";
}

/** Heurística: núcleos, memória e tipo de ponteiro. */
export function detectQuality(): QualityLevel {
  if (typeof navigator === "undefined") return "media";
  const cores = navigator.hardwareConcurrency ?? 4;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;
  const mobile = isCoarsePointer();
  const small =
    typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) < 500;

  if (cores <= 4 || mem <= 3 || (mobile && small)) return "baixa";
  if (mobile || cores <= 6 || mem <= 6) return "media";
  return cores >= 8 ? automaticCeiling() : "media";
}

/**
 * Limite de pixels por qualidade. No celular/tablet a faixa é bem mais
 * estreita (0,7–1,25) para segurar a temperatura e manter os quadros suaves.
 */
export function dprFor(q: QualityLevel): number | [number, number] {
  const mobile = isCoarsePointer();
  if (mobile) {
    if (q === "alta") return [0.8, 1.15];
    if (q === "media") return [0.7, 0.95];
    return [0.62, 0.8];
  }
  if (q === "alta") return [0.95, 1.5];
  if (q === "media") return [0.8, 1.2];
  return 0.7;
}

/**
 * Refino por placa de vídeo real (`detect-gpu` compara o modelo com uma tabela
 * de desempenho medido). A heurística acima responde na hora; esta versão
 * chega alguns milissegundos depois e corrige casos como notebook com muitos
 * núcleos e vídeo integrado fraco, ou celular novo com GPU forte.
 */
let gpuTier: Promise<QualityLevel> | null = null;

export function detectQualityByGpu(): Promise<QualityLevel> {
  if (gpuTier) return gpuTier;
  gpuTier = (async () => {
    const fallback = detectQuality();
    if (typeof navigator === "undefined") return fallback;
    // A narrow touch-screen has already selected the minimum safe preset.
    // Avoid allocating a second WebGL context just to run GPU detection while
    // the first match frame is competing for scarce mobile CPU/GPU time.
    if (fallback === "baixa" && isCoarsePointer()) return fallback;
    try {
      const { getGPUTier } = await import("detect-gpu");
      const tier = await getGPUTier({
        failIfMajorPerformanceCaveat: false,
        benchmarksURL: "/gpu-tables",
      });
      if (tier.type === "BLOCKLISTED" || tier.tier <= 1) return "baixa";
      if (tier.tier === 2) return fallback === "baixa" ? "baixa" : "media";
      // The table was measured on a far lighter scene, so it cannot lift a
      // shared chip above the ceiling.
      return fallback === "baixa" ? "media" : automaticCeiling();
    } catch {
      return fallback;
    }
  })();
  return gpuTier;
}

/** Um degrau abaixo/acima na escala de qualidade. */
export function lowerQuality(q: QualityLevel): QualityLevel {
  return q === "alta" ? "media" : "baixa";
}
export function higherQuality(q: QualityLevel): QualityLevel {
  return q === "baixa" ? "media" : "alta";
}
