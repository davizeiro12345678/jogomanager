import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { MultiplayerRoomRecord } from "@/lib/multiplayer.functions";
import { WaitingRoom } from "./WaitingRoom";

const { leagues } = vi.hoisted(() => ({
  leagues: {
    alfa: { id: "alfa", name: "Alfa FC", short: "ALF", primary: "#111111", secondary: "#eeeeee" },
    beta: { id: "beta", name: "Beta FC", short: "BET", primary: "#222222", secondary: "#dddddd" },
  },
}));
vi.mock("@/game/data/leagues", () => ({ CLUBS: leagues }));
vi.mock("@/components/game/Crest", () => ({ Crest: () => null }));
vi.mock("./RoomChat", () => ({ RoomChat: () => "chat" }));
vi.mock("@/i18n/provider", () => ({
  useT: () => ({ t: (key: string) => key, lang: "pt-BR" }),
}));

const host = "host";
const room = {
  id: "10000000-0000-4000-8000-000000000001",
  code: "ABCD2345",
  host_id: host,
  guest_id: null,
  host_club: "alfa",
  guest_club: null,
  server_seeded: true,
  status: "open",
  minute: 0,
  state: {},
  updated_at: "2026-11-08T03:00:00.000Z",
} as unknown as MultiplayerRoomRecord;

function render(patch: Partial<MultiplayerRoomRecord>, userId = host) {
  return renderToStaticMarkup(
    createElement(WaitingRoom, {
      room: { ...room, ...patch },
      userId,
      leaving: false,
      leaveError: null,
      onRoom: () => undefined,
      onLeave: () => undefined,
      onClose: () => undefined,
    }),
  );
}
const startButton = (html: string) =>
  html.match(/<button[^>]*>(?:(?!<\/button>).)*Começar a partida/)?.[0];

describe("waiting room", () => {
  it("shows the code and keeps the start closed until someone joins", () => {
    const html = render({});
    expect(html).toContain("ABCD2345");
    expect(html).toContain("Esperando alguém entrar");
    expect(startButton(html)).toContain('disabled=""');
  });

  it("lets only the host start a room with both clubs", () => {
    const ready = { status: "ready", guest_id: "guest", guest_club: "beta" };
    expect(startButton(render(ready))).toBeDefined();
    expect(startButton(render(ready))).not.toContain('disabled=""');
    const guest = render(ready, "guest");
    expect(startButton(guest)).toBeUndefined();
    expect(guest).toContain("Esperando o anfitrião começar a partida.");
  });

  it("ends with the official score seen from each side, and a way back", () => {
    const done = { status: "done", guest_id: "guest", guest_club: "beta", state: { hg: 2, ag: 1 } };
    expect(render(done)).toContain("Você venceu");
    const guest = render(done, "guest");
    expect(guest).toContain("Você perdeu");
    expect(guest).toContain("Voltar às salas");
    expect(startButton(guest)).toBeUndefined();
  });

  it("says when a room closed without a score", () => {
    const html = render({ status: "done", guest_id: "guest", guest_club: "beta" });
    expect(html).toContain("Sala encerrada");
    expect(html).toContain("Voltar às salas");
  });
});
