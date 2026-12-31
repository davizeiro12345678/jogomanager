import { GRAPHICS_PROFILES, type GraphicsTier } from "./contracts/graphics-profile";

/**
 * All adaptive rendering levers live in one resolved object.  A numeric
 * pressure stage is useful for the governor, but it is too easy to introduce
 * a stage that does not actually remove work from the scene.  Consumers use
 * this budget instead of inventing their own stage checks.
 */
/** How much geometry a scene may spend. `ultra` is reserved for desktop Alta
 * and Cinema: it only adds instanced or static vertices, never draw calls or
 * per-frame JavaScript. Every other profile keeps the `standard` meshes. */
export type GeometryDetail = "standard" | "ultra";

/** Geometry levers. They change what an existing draw contains. */
export type SceneGeometryBudget = Readonly<{
  detail: GeometryDetail;
  /** Metres around the lens where modelled supporters use the close mesh. */
  crowdCloseReach: number;
  /** Legs and arms of the distant modelled supporters. */
  crowdLimbs: boolean;
  /** Grass blades planted per visible chunk before the density setting. */
  grassBladesPerChunk: number;
  /** Rounded terraces, chairs and seated people instead of boxed printed rows.
   * Fixed for a match: rebuilding a stadium under pressure would be a freeze. */
  modelledSeats: boolean;
}>;

export type RuntimeSceneBudget = Readonly<{
  tier: GraphicsTier;
  geometry: SceneGeometryBudget;
  maxDrawCalls: number;
  stage: number;
  resolutionScale: number;
  textureScale: number;
  grassDensity: number;
  grassChunks: number;
  crowdInstances: number;
  crowdVisibleTiles: number;
  crowdUpdateSeconds: number;
  flagCount: number;
  propRings: number;
  heroPlayers: number;
  replayHeroPlayers: number;
  weatherDensity: number;
  goalFxDensity: number;
  shadows: boolean;
  post: "off" | "balanced" | "cinema";
}>;

/** The meshes every profile had before Alta received its own geometry budget. */
export const STANDARD_GEOMETRY: SceneGeometryBudget = {
  detail: "standard",
  crowdCloseReach: 0,
  crowdLimbs: false,
  grassBladesPerChunk: 560,
  modelledSeats: false,
};

const ULTRA_GEOMETRY: SceneGeometryBudget = {
  detail: "ultra",
  crowdCloseReach: 46,
  crowdLimbs: true,
  grassBladesPerChunk: 4_200,
  modelledSeats: true,
};

/** Pressure gives geometry back before it lowers crowd counts or heroes. Each
 * step only changes draw ranges or counts; no step rebuilds a mesh. */
export function sceneGeometryBudget(
  tier: GraphicsTier,
  stage: number,
  mobile: boolean,
): SceneGeometryBudget {
  if (mobile || (tier !== "alta" && tier !== "cinema")) return STANDARD_GEOMETRY;
  if (stage >= 3) return { ...STANDARD_GEOMETRY, modelledSeats: true };
  if (stage >= 1)
    return {
      ...ULTRA_GEOMETRY,
      crowdCloseReach: 24,
      crowdLimbs: stage < 2,
      grassBladesPerChunk: 2_100,
    };
  return ULTRA_GEOMETRY;
}

type BudgetBase = Omit<
  RuntimeSceneBudget,
  | "tier"
  | "geometry"
  | "maxDrawCalls"
  | "stage"
  | "resolutionScale"
  | "textureScale"
  | "shadows"
  | "post"
> & {
  post: "off" | "balanced" | "cinema";
};

const BASE: Record<GraphicsTier, BudgetBase> = {
  baixa: {
    grassDensity: 0.28,
    grassChunks: 4,
    crowdInstances: 768,
    crowdVisibleTiles: 6,
    crowdUpdateSeconds: 0.62,
    flagCount: 4,
    propRings: 4,
    heroPlayers: 0,
    replayHeroPlayers: 0,
    weatherDensity: 0.24,
    goalFxDensity: 0.28,
    post: "off",
  },
  media: {
    grassDensity: 0.54,
    grassChunks: 10,
    crowdInstances: 2_048,
    crowdVisibleTiles: 12,
    crowdUpdateSeconds: 0.42,
    flagCount: 12,
    propRings: 7,
    heroPlayers: 3,
    replayHeroPlayers: 4,
    weatherDensity: 0.54,
    goalFxDensity: 0.55,
    post: "balanced",
  },
  alta: {
    grassDensity: 1,
    grassChunks: 18,
    crowdInstances: 4_096,
    crowdVisibleTiles: 18,
    crowdUpdateSeconds: 0.3,
    flagCount: 24,
    propRings: 11,
    heroPlayers: 6,
    replayHeroPlayers: 10,
    weatherDensity: 1,
    goalFxDensity: 1,
    post: "balanced",
  },
  cinema: {
    grassDensity: 1.1,
    grassChunks: 20,
    crowdInstances: 5_120,
    crowdVisibleTiles: 18,
    crowdUpdateSeconds: 0.25,
    flagCount: 30,
    propRings: 13,
    heroPlayers: 8,
    replayHeroPlayers: 12,
    weatherDensity: 1.15,
    goalFxDensity: 1.15,
    post: "cinema",
  },
};

const clampStage = (stage: number) =>
  Number.isFinite(stage) ? Math.max(0, Math.min(8, Math.floor(stage))) : 0;

/** Share of the screen's points a shared video chip draws in a match. With its
 * effects and smooth edges this holds 60 pictures a second on an Iris Xe; the
 * full screen gave 45, and a match that starts there steps down in full view. */
const SHARED_CHIP_SCALE = 0.88;

/** Pixel ratio of a match on a shared chip. The pressure scale comes after the
 * cap: before it, the first step down of a dense screen changed nothing. */
export function sharedChipPixelRatio(wanted: number, pressureScale: number): number {
  return Math.min(1, wanted) * SHARED_CHIP_SCALE * pressureScale;
}

/** Resolve a visible, bounded scene at every quality-pressure stage. */
export function resolveRuntimeSceneBudget(
  tier: GraphicsTier,
  rawStage = 0,
  mobile = false,
  /** Shared video chip on automatic quality: the effect stack alone took 10 ms of
   * a 23 ms frame there. Média draws its effects in one pass for 1.2 ms, and they
   * bring the smooth edges, so they stay while the resolution gives way. */
  sharedGpu = false,
): RuntimeSceneBudget {
  const stage = clampStage(rawStage);
  const requested = BASE[tier];
  const basic = tier === "baixa";
  // Reserve mobile work for the athletes and ball before optional scenery.
  const base = mobile
    ? {
        ...requested,
        grassDensity: Math.min(requested.grassDensity, basic ? 0.24 : 0.42),
        grassChunks: Math.min(requested.grassChunks, basic ? 3 : 6),
        crowdInstances: Math.min(requested.crowdInstances, basic ? 512 : 1024),
        crowdVisibleTiles: Math.min(requested.crowdVisibleTiles, basic ? 4 : 6),
        crowdUpdateSeconds: Math.max(requested.crowdUpdateSeconds, basic ? 0.7 : 0.5),
        flagCount: Math.min(requested.flagCount, basic ? 2 : 6),
        propRings: Math.min(requested.propRings, basic ? 3 : 5),
        heroPlayers: Math.min(requested.heroPlayers, basic ? 0 : 1),
        replayHeroPlayers: Math.min(requested.replayHeroPlayers, basic ? 0 : 1),
        post: "off" as const,
      }
    : requested;
  const resolutionScale = stage >= 3 ? 0.66 : stage >= 2 ? 0.76 : stage >= 1 ? 0.88 : 1;
  const textureScale = stage >= 7 ? 0.5 : stage >= 5 ? 0.75 : 1;
  const grassScale = stage >= 4 ? 0.32 : stage >= 3 ? 0.58 : 1;
  const crowdScale = stage >= 6 ? 0.42 : stage >= 5 ? 0.62 : stage >= 4 ? 0.78 : 1;
  const propScale = stage >= 6 ? 0.48 : stage >= 5 ? 0.7 : 1;
  const effectsScale = stage >= 7 ? 0.18 : stage >= 4 ? 0.46 : stage >= 2 ? 0.72 : 1;
  // Heróis são a última alavanca: só caem quando o governador já espremeu o
  // resto da cena (estágio 7+). A quantidade inicial é derivada do orçamento
  // medido em `MatchPlayers` (`draw-budget.ts`).
  const heroScale = stage >= 8 ? 0.5 : stage >= 7 ? 0.66 : 1;

  const geometry = sceneGeometryBudget(tier, stage, mobile);

  return {
    tier,
    geometry,
    maxDrawCalls: mobile ? (basic ? 75 : 110) : GRAPHICS_PROFILES[tier].maxDrawCalls,
    stage,
    resolutionScale,
    textureScale,
    grassDensity: base.grassDensity * grassScale,
    grassChunks: Math.max(0, Math.round(base.grassChunks * grassScale)),
    crowdInstances: Math.max(0, Math.round(base.crowdInstances * crowdScale)),
    crowdVisibleTiles: Math.max(2, Math.round(base.crowdVisibleTiles * crowdScale)),
    crowdUpdateSeconds: base.crowdUpdateSeconds * (stage >= 5 ? 1.75 : 1),
    flagCount: Math.max(0, Math.round(base.flagCount * propScale)),
    // Fewer rings rebuild every seat of the modelled bowl in the middle of play.
    propRings: geometry.modelledSeats
      ? base.propRings
      : Math.max(3, Math.round(base.propRings * propScale)),
    heroPlayers: Math.max(0, Math.round(base.heroPlayers * heroScale)),
    replayHeroPlayers: Math.max(0, Math.round(base.replayHeroPlayers * heroScale)),
    weatherDensity: base.weatherDensity * effectsScale,
    goalFxDensity: base.goalFxDensity * effectsScale,
    // Dynamic shadows are the biggest GPU cost on phones; drop them before crowd/heroes.
    shadows: stage < 3 && !mobile,
    post:
      stage >= (!sharedGpu ? 2 : tier === "media" ? 5 : 0)
        ? "off"
        : stage >= 1 && base.post === "cinema"
          ? "balanced"
          : base.post,
  };
}
