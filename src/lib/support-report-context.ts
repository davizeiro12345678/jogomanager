import { fillMessage } from "@/i18n/feature-messages";
import type { supportMessages } from "@/i18n/support-messages";

/**
 * Minimal report context transported to the existing authenticated support
 * ticket form. The room ID alone is not evidence or a membership assertion.
 */
const ROOM_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function reportRoomFromSearch(search: string): string | null {
  try {
    const roomId = new URLSearchParams(search).get("reportRoom");
    return roomId && ROOM_ID.test(roomId) ? roomId.toLowerCase() : null;
  } catch {
    return null;
  }
}

export function reportPrefill(roomId: string | null, copy: ReturnType<typeof supportMessages>) {
  if (!roomId || !ROOM_ID.test(roomId)) return null;
  return {
    category: "report" as const,
    subject: copy.reportSubject,
    message: [
      fillMessage(copy.reportRoom, { room: roomId.toLowerCase() }),
      copy.reportWhat,
      `${copy.reportWhen} `,
      copy.reportPrivacy,
    ].join("\n"),
  };
}
