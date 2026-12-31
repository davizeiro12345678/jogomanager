import { describe, expect, it } from "vitest";

import { multiplayerLobbyMessages } from "./multiplayer-lobby-messages";

describe("lobby words about a room made for a friend", () => {
  it.each([
    ["pt-BR", /ocupada ou fechada/],
    ["en", /full or closed/],
    ["es", /ocupada o cerrada/],
  ] as const)("says in %s that the room is public and why a right code can fail", (lang, taken) => {
    const text = multiplayerLobbyMessages(lang);
    expect(text.createHint.toLowerCase()).toContain(text.rooms.toLowerCase());
    expect(text.codeNotFound).toMatch(taken);
  });
});
