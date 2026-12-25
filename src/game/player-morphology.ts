import { makeLookRng, shade } from "./player-model";

export interface FaceMorphology {
  jaw: number;
  cheek: number;
  temple: number;
  noseWidth: number;
  noseProjection: number;
  eyeSpacing: number;
  eyeWidth: number;
  eyeOpening: number;
  mouthWidth: number;
  lipVolume: number;
  hairline: number;
  parting: number;
  /** Small deterministic offsets keep procedural faces from reading as mirrored copies. */
  eyeAsymmetry: number;
  browAsymmetry: number;
  noseDeviation: number;
  cheekAsymmetry: number;
  mouthTilt: number;
  /** Macro silhouette variation is shared by scalp and facial landmarks. */
  cranialDepth: number;
  chinWidth: number;
  chinProjection: number;
}

/**
 * Heights of the facial landmarks, in head radii from the centre of the skull.
 * An adult pupil sits half way between chin and crown and the mouth closes at
 * three fifths of the way from the pupil to the chin. With both set higher the
 * cranium was too low and the chin too tall, which is how a toy is proportioned.
 */
export const FACE = { brow: 0.21, eye: 0.04, mouth: -0.652 } as const;

const faces = new Map<number, Readonly<FaceMorphology>>();

/** Keep the athlete's tone identity while avoiding overly yellow albedo
 * under the daylight/ACES pipeline. This only changes rendered skin. */
export function skinAlbedo(color: string): string {
  const hex = color.replace("#", "");
  const rgb = [0, 2, 4].map((start) => parseInt(hex.slice(start, start + 2), 16));
  // Filmic tone mapping and the match grade push warm mid-tones to orange:
  // pull the pigment a little towards its own luminance before they act.
  const luminance = rgb[0]! * 0.3 + rgb[1]! * 0.59 + rgb[2]! * 0.11;
  const muted = rgb.map((channel) => channel + (luminance - channel) * 0.16);
  // The touch of blue cools a fair skin; the same amount turned a dark one violet.
  const cool = 16 * Math.min(1, luminance / 170) ** 2;
  const corrected = [muted[0]! * 0.97, muted[1]! * 0.955, muted[2]! * 0.93 + cool];
  return (
    "#" +
    corrected
      .map((value) =>
        Math.min(255, Math.max(0, Math.round(value)))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

/** The iris carries the pigment of the skin around it: a light eye drawn for a
 * dark complexion settles into brown. The saved look keeps its own colour. */
export function irisTone(look: { eyeColor: string; skin: string }): string {
  const read = (hex: string) =>
    [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as [number, number, number];
  const skin = read(look.skin);
  const luminance = skin[0] * 0.3 + skin[1] * 0.59 + skin[2] * 0.11;
  const brown = [58, 40, 27];
  const share = Math.min(1, Math.max(0, (168 - luminance) / 50)) * 0.92;
  return `#${read(look.eyeColor)
    .map((value, i) =>
      Math.round(value + (brown[i]! - value) * share)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

const CLOTH_CEILING = 226;

/** Even new white cotton returns about four fifths of the light. A pure white
 * albedo clipped under the stadium key and erased every fold and shadow. */
export function clothAlbedo(color: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match) return color;
  const channels = [0, 2, 4].map((start) => parseInt(match[1]!.slice(start, start + 2), 16));
  const brightest = Math.max(...channels);
  if (brightest <= CLOTH_CEILING) return color;
  return `#${channels
    .map((value) =>
      Math.round((value * CLOTH_CEILING) / brightest)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** A neon upper is bright, not a lamp: at full pigment it lost all its shape. */
export const bootAlbedo = (color: string): string => shade(color, -0.24);

/** What covers an arm below the short sleeve: a long sleeve, a thermal layer or
 * nothing. The distant athlete painted only long forearms and forgot the
 * thermal layer, so an arm changed colour when the camera came closer. */
export function armAlbedo(
  look: { sleeves: string; undershirt: boolean; undershirtColor: string; skin: string },
  shirt: string,
): string {
  if (look.sleeves === "long") return clothAlbedo(shirt);
  return look.undershirt ? clothAlbedo(look.undershirtColor) : skinAlbedo(look.skin);
}

/** A separate random stream preserves the saved athlete's skin, physique,
 * haircut and accessories when additional facial landmarks are introduced. */
export function faceMorphology(seed: number): Readonly<FaceMorphology> {
  const existing = faces.get(seed);
  if (existing) return existing;
  const rng = makeLookRng(seed ^ 0x6a09e667);
  const range = (lo: number, hi: number) => lo + (hi - lo) * rng();
  const silhouetteRng = makeLookRng(seed ^ 0xbb67ae85);
  const silhouetteRange = (lo: number, hi: number) => lo + (hi - lo) * silhouetteRng();
  const face = Object.freeze({
    // Wide enough that two team-mates are told apart by their faces, not only
    // by their hair: a squad of average faces reads as one man copied.
    jaw: range(0.91, 1.1),
    cheek: range(0.945, 1.065),
    temple: range(0.965, 1.035),
    noseWidth: range(0.1, 0.168),
    noseProjection: range(0.135, 0.212),
    eyeSpacing: range(0.33, 0.38),
    eyeWidth: range(0.152, 0.178),
    eyeOpening: range(0.09, 0.114),
    mouthWidth: range(0.232, 0.292),
    lipVolume: range(0.018, 0.034),
    hairline: range(-0.015, 0.055),
    parting: range(-0.6, 0.6),
    // Appended samples preserve all existing seeded face and hair landmarks.
    eyeAsymmetry: range(-0.012, 0.012),
    browAsymmetry: range(-0.018, 0.018),
    noseDeviation: range(-0.012, 0.012),
    cheekAsymmetry: range(-0.045, 0.045),
    mouthTilt: range(-0.018, 0.018),
    cranialDepth: silhouetteRange(0.945, 1.065),
    chinWidth: silhouetteRange(0.9, 1.12),
    chinProjection: silhouetteRange(0.88, 1.15),
  });
  if (faces.size >= 256) faces.delete(faces.keys().next().value!);
  faces.set(seed, face);
  return face;
}
