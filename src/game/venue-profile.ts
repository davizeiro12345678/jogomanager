import { familyForClub, stadiumMaterials } from "./stadium-family";
import { stadiumStyleFor } from "./customStyle";

export type VenueFamily =
  "municipal" | "traditional" | "modern" | "grand" | "monumental" | "default";
export function venueFamily(capacity?: number): VenueFamily {
  if (!capacity || !Number.isFinite(capacity) || capacity <= 0) return "default";
  if (capacity < 15000) return "municipal";
  if (capacity < 30000) return "traditional";
  if (capacity < 50000) return "modern";
  return capacity < 70000 ? "grand" : "monumental";
}
export function venueProfile(club: string, capacity?: number) {
  const style = stadiumStyleFor(club);
  const bySize = venueFamily(capacity ?? style?.capacity);
  const family = bySize === "default" && club ? familyForClub(club) : bySize;
  const roof =
    style?.roof ?? (stadiumMaterials(family).roofCoverage === "partial" ? "parcial" : "total");
  return { family, roof, accent: style?.seatColor };
}
