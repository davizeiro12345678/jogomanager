import { clearClubStyle } from "@/game/customStyle";
import { LEAGUES } from "@/game/data/leagues";
import {
  applyCustomToWorld,
  readCustom,
  revertCustomWorld,
  type CustomData,
} from "@/lib/customData";
import { applyMyClubToWorld } from "@/lib/myClub";

export type EditorTabProps = { data: CustomData; onChange: () => void };
/** What the last action did, said once above the content. */
export type EditorNote = { ok: boolean; text: string } | null;
export type ClubPick = { leagueId: string; clubId: string };

/**
 * The league list opens on the league of the club being shown. A club of a
 * league that is not loaded keeps its id: opening a player must not move him.
 */
export function pickFor(clubId?: string): ClubPick {
  const league = LEAGUES.find((l) => l.clubs.some((c) => c.id === clubId));
  if (league && clubId) return { leagueId: league.id, clubId };
  const first = LEAGUES[0]!;
  return { leagueId: first.id, clubId: clubId || first.clubs[0]!.id };
}

/**
 * Runs one edit and puts the game back together from what is stored: official
 * clubs first, then the person's own club, then the edits. Without this an edit
 * that was removed stayed on screen until the page was opened again.
 */
export function applyEdit<T>(edit: () => T): T {
  const edited = Object.keys(readCustom().clubs);
  const result = edit();
  edited.forEach(clearClubStyle);
  revertCustomWorld();
  applyMyClubToWorld();
  applyCustomToWorld();
  return result;
}

/** The middle square of an image file, small enough to be stored. */
export async function readImage(file: File, size: number): Promise<string> {
  const image = new Image();
  image.src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
  await image.decode();
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context || !side) throw new Error("image without a size");
  const [x, y] = [(image.width - side) / 2, (image.height - side) / 2];
  context.drawImage(image, x, y, side, side, 0, 0, size, size);
  return canvas.toDataURL("image/png");
}

/** Keeps a typed number inside its limits; a blank or broken one becomes `fallback`. */
export function clampNumber(
  typed: string,
  { min, max, step }: { min: number; max: number; step: number },
  fallback: number,
): number {
  const value = typed === "" ? Number.NaN : Number(typed);
  if (!Number.isFinite(value)) return fallback;
  const inside = Math.min(max, Math.max(min, value));
  return step < 1 ? inside : Math.round(inside);
}
