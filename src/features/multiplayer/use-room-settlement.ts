import { useEffect, useRef, useState } from "react";

import { isSettlementLeaseExpired, MATCH_SETTLEMENT_LEASE_MS } from "@/lib/multiplayer-settlement";
import type { MultiplayerRoomRecord as Room } from "@/lib/multiplayer.functions";
import { reportSilent } from "@/lib/silent-errors";

const ATTEMPTS = 5;
/** Two browsers may be ten real seconds apart: the other one still sees its own whistle. */
export const OTHER_WHISTLE_MS = 12_000;

/** How long until this browser asks for the official score; null when it must not ask. */
function settlementDelay(
  room: Pick<Room, "status" | "updated_at">,
  owed: boolean,
  asked: number,
  reason: string | null,
  whistled: boolean,
): number | null {
  const settling = room.status === "settling";
  if (!settling && !(owed && room.status === "live")) return null;
  // The other request may still be alive: ask only when its lease has run out.
  // Or the server says that the match cannot be over yet.
  if (
    reason === "settling" ||
    reason === "too_early" ||
    (settling && !isSettlementLeaseExpired(room.updated_at))
  )
    return MATCH_SETTLEMENT_LEASE_MS + 1000;
  if (asked) return 3000;
  return settling || whistled ? 0 : OTHER_WHISTLE_MS;
}

/**
 * Asks the server for the official score of a finished match, and asks again when
 * the request is lost. Both players do it: the server lets only one publish. Rooms
 * of the match authority settle by themselves.
 */
export function useRoomSettlement(room: Room, owed: boolean, online: boolean) {
  const { id, status, updated_at } = room;
  const legacy = room.settlement_authority !== "websocket";
  const asked = useRef(0);
  /** The other player had time to reach the end; a press of the button never waits. */
  const whistled = useRef(false);
  const [answer, setAnswer] = useState<{ reason: string | null }>({ reason: null });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!legacy || !online || failed) return;
    const delay = settlementDelay(
      { status, updated_at },
      owed,
      asked.current,
      answer.reason,
      whistled.current,
    );
    if (delay === null) return;
    const ask = async () => {
      // A request that never answers is asked again like one that was lost.
      timer = window.setTimeout(() => void ask(), MATCH_SETTLEMENT_LEASE_MS + 1000);
      const attempt = ++asked.current;
      whistled.current = true;
      let reason: string | null = null;
      try {
        const { finishMatchRoom } = await import("@/lib/multiplayer.functions");
        const result = await finishMatchRoom({ data: { roomId: id } });
        if (result.ok) return;
        reason = result.reason;
        // The server is well and only the time is missing: this is not a failed try.
        if (reason === "too_early") asked.current = 0;
      } catch (error) {
        reportSilent("multiplayer.operation", error, {
          classification: "fatal",
          feature: "rooms",
          phase: "finish",
          dedupeKey: "room-finish",
        });
      }
      if (attempt >= ATTEMPTS && reason !== "too_early") setFailed(true);
      else setAnswer({ reason });
    };
    let timer = window.setTimeout(() => void ask(), delay);
    return () => window.clearTimeout(timer);
  }, [answer, failed, id, legacy, online, owed, status, updated_at]);

  return {
    failed,
    early: status === "live" && answer.reason === "too_early",
    retry: () => {
      asked.current = 0;
      setAnswer({ reason: null });
      setFailed(false);
    },
  };
}
