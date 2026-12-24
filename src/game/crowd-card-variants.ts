/** Four deterministic distant silhouettes share one alpha-tested atlas
 * and one instanced draw. The WebGPU path retains the single-card fallback. */
export const CROWD_CARD_VARIANTS = 4;

export function crowdCardVariant(style: number): number {
  if (!Number.isFinite(style)) return 0;
  return Math.max(0, Math.min(CROWD_CARD_VARIANTS - 1, Math.floor(style * CROWD_CARD_VARIANTS)));
}

/** Shader-side coordinate patch. USE_MAP guards both the varying and sampler. */
export function injectCrowdCardAtlasUv(vertexShader: string): string {
  const include = "#include <uv_vertex>";
  if (!vertexShader.includes(include) || vertexShader.includes("CROWD_CARD_ATLAS"))
    return vertexShader;
  return vertexShader.replace(
    include,
    `${include}
    #ifdef USE_MAP
    // CROWD_CARD_ATLAS: four poses, selected with an existing per-seat float.
    vMapUv.x = (vMapUv.x + floor(clamp(crowdStyle.x, 0.0, 0.999999) * 4.0)) / 4.0;
    #endif`,
  );
}
