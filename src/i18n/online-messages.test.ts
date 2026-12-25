import { describe, expect, it } from "vitest";

import { assistantMessages } from "./assistant-messages";
import { globalChatMessages } from "./global-chat-messages";
import { moderationReviewMessages } from "./moderation-review-messages";
import { multiplayerLiveMessages } from "./multiplayer-live-messages";
import { multiplayerLobbyMessages } from "./multiplayer-lobby-messages";
import { multiplayerMatchmakingMessages } from "./multiplayer-matchmaking-messages";
import { multiplayerRoomMessages } from "./multiplayer-room-messages";
import { roomChatMessages } from "./room-chat-messages";
import { supportMessages } from "./support-messages";

const slots = (message: string) => (message.match(/\{\w+\}/g) ?? []).sort();

describe("online screens speak Portuguese, English and Spanish", () => {
  it.each([
    ["assistant", assistantMessages],
    ["global chat", globalChatMessages],
    ["moderation", moderationReviewMessages],
    ["live match", multiplayerLiveMessages],
    ["lobby", multiplayerLobbyMessages],
    ["matchmaking", multiplayerMatchmakingMessages],
    ["room", multiplayerRoomMessages],
    ["room chat", roomChatMessages],
    ["support", supportMessages],
  ])("%s has the same messages and values in the three languages", (_name, messages) => {
    const pt: Record<string, string> = messages("pt-BR");
    for (const lang of ["en", "es"] as const) {
      const other: Record<string, string> = messages(lang);
      expect(Object.keys(other).sort()).toEqual(Object.keys(pt).sort());
      for (const [key, text] of Object.entries(pt)) {
        expect(other[key]?.trim(), key).toBeTruthy();
        expect(slots(other[key]!), key).toEqual(slots(text));
      }
    }
  });
});
