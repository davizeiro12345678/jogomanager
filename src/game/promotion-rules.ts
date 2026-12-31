/** Who goes up and down. Apart from the regulations because the first screens never ask. */
import { REGULATION_BASE_YEAR, REGULATION_SOURCES } from "./competition-regulations";

export interface PromotionRule {
  direct: number;
  playoff: number;
  candidates: number;
  againstUpper: boolean;
  source?: string;
  adapted?: boolean;
}
/** Cada chave é a divisão de CIMA de uma ligação explícita em pyramid.ts. */
/** direct places, play-off places, clubs in the play-off, and against whom the last ones play. */
const ACCESS: Record<string, readonly [number, number, number, ("upper" | "own")?, "adapted"?]> = {
  // Europe, seasons 2026 and 2026-27.
  sco: [1, 1, 3, "upper"],
  sco2: [1, 1, 3, "upper"],
  x4669: [1, 1, 3, "upper"],
  // One place, among the champions of the Highland and the two Lowland leagues.
  x4670: [0, 1, 3, "upper"],
  hrv: [1, 0, 0],
  x4952: [1, 1, 1, "upper", "adapted"],
  aut: [1, 0, 0],
  bel: [1, 1, 4],
  sui: [1, 1, 1, "upper"],
  x4713: [1, 0, 0],
  svk: [1, 1, 1, "upper"],
  svn: [1, 1, 1, "upper"],
  irl: [1, 1, 4, "upper"],
  est: [1, 1, 1, "upper"],
  fin: [1, 1, 1, "upper"],
  x5474: [1, 1, 1, "upper"],
  hun: [1, 1, 1, "upper"],
  cze: [1, 2, 2, "upper"],
  isl: [1, 1, 4],
  bul: [1, 2, 2, "upper"],
  nor: [2, 1, 4, "upper"],
  swe: [2, 1, 2, "upper"],
  ukr: [2, 2, 2, "upper"],
  rus: [2, 2, 2, "upper"],
  rou: [2, 2, 2, "upper"],
  tur: [2, 1, 5],
  tur2: [2, 2, 8],
  // Six change places between the 2. and the 3. Lig.
  w205a: [3, 3, 6, "own", "adapted"],
  pol: [2, 1, 4],
  x4661: [2, 1, 4],
  // The champions of the four groups of the III liga.
  x5709: [4, 0, 0],
  ned: [2, 1, 6, "upper"],
  // Only reserve sides change with the Tweede Divisie; the game sends the best first team.
  ned2: [1, 0, 0, "own", "adapted"],
  fra2: [2, 1, 4, "upper"],
  x4637: [3, 0, 0],
  x4639: [3, 1, 2],
  x4590: [2, 2, 12],
  x5086: [10, 0, 0, "own", "adapted"],
  x5087: [18, 9, 18, "own", "adapted"],
  y5340: [9, 0, 0],
  x5216: [4, 0, 0, "own", "adapted"],
  x4665: [0, 4, 8, "own", "adapted"],
  // Americas, season 2026.
  arg2: [0, 4, 5, "own", "adapted"],
  bol: [1, 1, 1, "upper"],
  chi: [1, 1, 7],
  chi2: [1, 0, 0],
  per: [1, 1, 4, "own", "adapted"],
  uru: [2, 1, 4, "own", "adapted"],
  ven: [1, 0, 0],
  // Asia and Africa.
  x4824: [2, 1, 4],
  x4628: [2, 1, 1, "upper"],
  mar: [2, 2, 2, "upper"],
  ind: [1, 0, 0],
};
export function promotionRule(upper: string, year = REGULATION_BASE_YEAR): PromotionRule {
  const rules: Record<string, PromotionRule> = {
    bra: {
      direct: 2,
      playoff: 2,
      candidates: 4,
      againstUpper: false,
      source: REGULATION_SOURCES.brazil,
    },
    bra2: {
      direct: 0,
      playoff: 4,
      candidates: 8,
      againstUpper: false,
      source: REGULATION_SOURCES.brazil,
    },
    bra3: {
      direct: 0,
      playoff: 6,
      candidates: 64,
      againstUpper: false,
      source: REGULATION_SOURCES.serieD,
    },
    eng: {
      direct: 2,
      playoff: 1,
      candidates: year >= 2026 ? 6 : 4,
      againstUpper: false,
      source: REGULATION_SOURCES.england,
    },
    eng2: {
      direct: 2,
      playoff: 1,
      candidates: 4,
      againstUpper: false,
      source: REGULATION_SOURCES.england,
    },
    x4396: {
      direct: 3,
      playoff: 1,
      candidates: 4,
      againstUpper: false,
      source: REGULATION_SOURCES.england,
    },
    x4397: { direct: 1, playoff: 1, candidates: 6, againstUpper: false, adapted: true },
    esp: {
      direct: 2,
      playoff: 1,
      candidates: 4,
      againstUpper: false,
      source: REGULATION_SOURCES.spain,
    },
    esp2: { direct: 2, playoff: 2, candidates: 8, againstUpper: false, adapted: true },
    ita: { direct: 2, playoff: 1, candidates: 6, againstUpper: false, adapted: true },
    ger: {
      direct: 2,
      playoff: 1,
      candidates: 1,
      againstUpper: true,
      source: REGULATION_SOURCES.germany,
    },
    ger2: {
      direct: 2,
      playoff: 1,
      candidates: 1,
      againstUpper: true,
      source: REGULATION_SOURCES.germany,
    },
    fra: {
      direct: 2,
      playoff: 1,
      candidates: 3,
      againstUpper: true,
      source: REGULATION_SOURCES.france,
    },
    por: {
      direct: 2,
      playoff: 1,
      candidates: 1,
      againstUpper: true,
      source: REGULATION_SOURCES.portugal,
    },
    por2: {
      direct: 2,
      playoff: 1,
      candidates: 1,
      againstUpper: true,
      source: REGULATION_SOURCES.portugal,
    },
    mex: { direct: 0, playoff: 0, candidates: 0, againstUpper: false, adapted: true },
    jpn: { direct: 2, playoff: 1, candidates: 4, againstUpper: false, adapted: true },
  };
  // K League, 2027 on: one direct place and the runner-up against the last but one.
  const access =
    upper === "kor" && year > 2026 ? ([1, 1, 1, "upper", "adapted"] as const) : ACCESS[upper];
  if (access) {
    const [direct, playoff, candidates, against, adapted] = access;
    return {
      direct,
      playoff,
      candidates,
      againstUpper: against === "upper",
      ...(adapted ? { adapted: true } : {}),
    };
  }
  return (
    rules[upper] ?? { direct: 2, playoff: 0, candidates: 0, againstUpper: false, adapted: true }
  );
}
