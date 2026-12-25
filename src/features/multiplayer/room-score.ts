import type { MultiplayerRoomRecord } from "@/lib/multiplayer.functions";

/** The score the server confirmed; null for a room that closed without one. */
export function officialScore(
  room: Pick<MultiplayerRoomRecord, "server_seeded" | "status" | "state">,
): { home: number; away: number } | null {
  if (!room.server_seeded || room.status !== "done") return null;
  const { hg, ag } = (room.state ?? {}) as { hg?: unknown; ag?: unknown };
  return typeof hg === "number" &&
    typeof ag === "number" &&
    Number.isInteger(hg) &&
    Number.isInteger(ag)
    ? { home: hg, away: ag }
    : null;
}
