export type StadiumFamilyId =
  "municipal" | "tradicional" | "arena_moderna" | "grande_estadio" | "monumental";

export interface StadiumFamilySpec {
  readonly id: StadiumFamilyId;
  readonly label: string;
  readonly ringDelta: number;
  readonly concreteDay: string;
  readonly concreteNight: string;
  readonly steelColor: string;
  readonly steelRoughness: number;
  readonly steelMetalness: number;
  readonly wallDay: string;
  readonly wallNight: string;
  readonly fasciaEmissiveNight: number;
  readonly roofCoverage: "partial" | "full";
}

const FAMILIES: Record<StadiumFamilyId, StadiumFamilySpec> = {
  municipal: {
    id: "municipal",
    label: "Municipal",
    ringDelta: -2,
    concreteDay: "#62686c",
    concreteNight: "#323942",
    steelColor: "#535d67",
    steelRoughness: 0.56,
    steelMetalness: 0.64,
    wallDay: "#485058",
    wallNight: "#2b323b",
    fasciaEmissiveNight: 0.14,
    roofCoverage: "partial",
  },
  tradicional: {
    id: "tradicional",
    label: "Tradicional",
    ringDelta: -1,
    concreteDay: "#565d64",
    concreteNight: "#2b3440",
    steelColor: "#4c5762",
    steelRoughness: 0.52,
    steelMetalness: 0.68,
    wallDay: "#3f4852",
    wallNight: "#262e38",
    fasciaEmissiveNight: 0.22,
    roofCoverage: "partial",
  },
  arena_moderna: {
    id: "arena_moderna",
    label: "Arena moderna",
    ringDelta: 0,
    concreteDay: "#4b525a",
    concreteNight: "#262f3b",
    steelColor: "#46515c",
    steelRoughness: 0.48,
    steelMetalness: 0.72,
    wallDay: "#38414a",
    wallNight: "#232a33",
    fasciaEmissiveNight: 0.3,
    roofCoverage: "full",
  },
  grande_estadio: {
    id: "grande_estadio",
    label: "Grande estádio",
    ringDelta: 1,
    concreteDay: "#485059",
    concreteNight: "#232c38",
    steelColor: "#434e59",
    steelRoughness: 0.46,
    steelMetalness: 0.74,
    wallDay: "#333c46",
    wallNight: "#1f2731",
    fasciaEmissiveNight: 0.34,
    roofCoverage: "full",
  },
  monumental: {
    id: "monumental",
    label: "Monumental",
    ringDelta: 2,
    concreteDay: "#444c56",
    concreteNight: "#202935",
    steelColor: "#3e4954",
    steelRoughness: 0.44,
    steelMetalness: 0.76,
    wallDay: "#2e3741",
    wallNight: "#1c232d",
    fasciaEmissiveNight: 0.38,
    roofCoverage: "full",
  },
};

const BY_VENUE = {
  municipal: FAMILIES.municipal,
  traditional: FAMILIES.tradicional,
  modern: FAMILIES.arena_moderna,
  grand: FAMILIES.grande_estadio,
  monumental: FAMILIES.monumental,
} as const;

export function stadiumMaterials(family: import("./venue-profile").VenueFamily) {
  return family === "default" ? FAMILIES.arena_moderna : BY_VENUE[family];
}

export function familyForClub(club: string) {
  const id = resolveStadiumFamily(club).id;
  return (
    {
      municipal: "municipal",
      tradicional: "traditional",
      arena_moderna: "modern",
      grande_estadio: "grand",
      monumental: "monumental",
    } as const
  )[id];
}

const MONUMENTAL_CLUBS = new Set([
  "fla",
  "rma",
  "bar",
  "mun",
  "liv",
  "mci",
  "bay",
  "psg",
  "mil",
  "int_it",
  "riv",
  "boc",
  "sao",
  "cor",
  "pal",
]);

function hashClub(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function resolveStadiumFamily(
  clubId?: string | null,
  strength?: number | null,
): StadiumFamilySpec {
  const id = typeof clubId === "string" ? clubId.trim().toLowerCase() : "";
  if (id && MONUMENTAL_CLUBS.has(id)) {
    return FAMILIES.monumental;
  }
  if (typeof strength === "number" && Number.isFinite(strength)) {
    if (strength >= 85) return FAMILIES.monumental;
    if (strength >= 80) return FAMILIES.grande_estadio;
    if (strength >= 74) return FAMILIES.arena_moderna;
    if (strength >= 68) return FAMILIES.tradicional;
    return FAMILIES.municipal;
  }
  if (!id) return FAMILIES.arena_moderna;
  const bucket = hashClub(id) % 5;
  if (bucket === 0) return FAMILIES.municipal;
  if (bucket === 1) return FAMILIES.tradicional;
  if (bucket === 2) return FAMILIES.arena_moderna;
  if (bucket === 3) return FAMILIES.grande_estadio;
  return FAMILIES.monumental;
}
