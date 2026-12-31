import { DEFAULT_VISUAL, type VisualSettings } from "./visual-settings";

type QualityKey =
  | "frameTarget"
  | "quality"
  | "adaptive"
  | "textureDetail"
  | "playerDetail"
  | "grassDensity"
  | "crowdDensity"
  | "shadows"
  | "postFx"
  | "postIntensity"
  | "particles"
  | "resolutionScale";
type QualityPatch = Pick<VisualSettings, QualityKey>;

export const GRAPHICS_PRESETS = [
  {
    id: "performance",
    patch: {
      frameTarget: "auto",
      quality: "baixa",
      adaptive: true,
      textureDetail: "media",
      playerDetail: "padrao",
      grassDensity: 0.25,
      crowdDensity: 0.4,
      shadows: "desligadas",
      postFx: false,
      postIntensity: 0.5,
      particles: 0.3,
      resolutionScale: 0.75,
    },
  },
  {
    id: "balanced",
    patch: {
      frameTarget: "auto",
      quality: "media",
      adaptive: true,
      textureDetail: "alta",
      playerDetail: "padrao",
      grassDensity: 0.55,
      crowdDensity: 0.65,
      shadows: "auto",
      postFx: true,
      postIntensity: 0.72,
      particles: 0.6,
      resolutionScale: 0.9,
    },
  },
  {
    id: "broadcast",
    patch: {
      frameTarget: "auto",
      quality: "alta",
      adaptive: true,
      textureDetail: "alta",
      playerDetail: "detalhado",
      grassDensity: 0.85,
      crowdDensity: 0.9,
      shadows: "auto",
      postFx: true,
      postIntensity: 0.9,
      particles: 1,
      resolutionScale: 1,
    },
  },
  {
    id: "performance120",
    patch: {
      quality: "alta",
      frameTarget: 120,
      adaptive: true,
      textureDetail: "alta",
      playerDetail: "detalhado",
      grassDensity: 0.78,
      crowdDensity: 0.82,
      shadows: "desligadas",
      postFx: false,
      postIntensity: 0.64,
      particles: 0.8,
      resolutionScale: 1,
    },
  },
  {
    id: "cinema",
    patch: {
      frameTarget: "auto",
      quality: "cinema",
      adaptive: false,
      textureDetail: "alta",
      playerDetail: "detalhado",
      grassDensity: 1.15,
      crowdDensity: 1,
      shadows: "ligadas",
      postFx: true,
      postIntensity: 1.1,
      particles: 1,
      resolutionScale: 1.15,
    },
  },
] as const satisfies readonly {
  id: string;
  patch: QualityPatch;
}[];

export type GraphicsPresetId = (typeof GRAPHICS_PRESETS)[number]["id"];

/** Only rendering preferences change. Club styling, weather and replay
 * camera choices belong to the player and survive every profile switch. */
export function graphicsPresetPatch(id: GraphicsPresetId): QualityPatch {
  return { ...GRAPHICS_PRESETS.find((preset) => preset.id === id)!.patch };
}

/** Nothing was chosen yet: the game picks the level for the device. */
export function untouchedGraphics(settings: VisualSettings): boolean {
  return (Object.keys(GRAPHICS_PRESETS[0].patch) as QualityKey[]).every(
    (key) => settings[key] === DEFAULT_VISUAL[key],
  );
}

export function activeGraphicsPreset(settings: VisualSettings): GraphicsPresetId | null {
  return (
    GRAPHICS_PRESETS.find(({ patch }) =>
      (Object.keys(patch) as QualityKey[]).every((key) => settings[key] === patch[key]),
    )?.id ?? null
  );
}
