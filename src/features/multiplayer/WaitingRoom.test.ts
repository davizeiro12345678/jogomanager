import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { MultiplayerRoomRecord } from "@/lib/multiplayer.functions";
import { installTestDom, mountScreen } from "./test-dom";
import { WaitingRoom } from "./WaitingRoom";

const { leagues, settlement, view } = vi.hoisted(() => ({
  view: { lang: "pt-BR", online: true },
  settlement: { failed: false, early: false, retry: vi.fn() },
  leagues: {
    alfa: { id: "alfa", name: "Alfa FC", short: "ALF", primary: "#111111", secondary: "#eeeeee" },
    beta: { id: "beta", name: "Beta FC", short: "BET", primary: "#222222", secondary: "#dddddd" },
  },
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) =>
    createElement("a", { href: to }, children),
}));
vi.mock("@/game/data/leagues", () => ({ CLUBS: leagues }));
vi.mock("@/components/game/Crest", () => ({ Crest: () => null }));
vi.mock("./RoomChat", () => ({ RoomChat: () => "chat" }));
vi.mock("./use-room-settlement", () => ({ useRoomSettlement: () => settlement }));
vi.mock("@/i18n/provider", () => ({
  useT: () => ({ t: (key: string) => key, lang: view.lang }),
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

const onFinished = vi.fn();
const element = (patch: Partial<MultiplayerRoomRecord>, userId = host, finished = false) =>
  createElement(WaitingRoom, {
    room: { ...room, ...patch },
    userId,
    online: view.online,
    finished,
    leaving: false,
    leaveError: null,
    onFinished,
    onRoom: () => undefined,
    onLeave: () => undefined,
    onClose: () => undefined,
  });
const render = (...args: Parameters<typeof element>) => renderToStaticMarkup(element(...args));
installTestDom();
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
    expect(html).toContain("terminou sem placar oficial");
    expect(html).toContain("Voltar às salas");
  });

  const pair = { guest_id: "guest", guest_club: "beta" };

  it.each([
    ["ready", "A sala foi fechada antes do início"],
    ["settling", "terminou sem placar oficial"],
  ])("tells a room closed from %s apart", async (status, words) => {
    const { container, show, unmount } = await mountScreen(element({ ...pair, status }));
    await show(element({ ...pair, status: "done" }));
    expect(container.textContent).toContain(words);
    await unmount();
  });

  it("warns the guest that leaving closes the room for both", () => {
    const ready = { ...pair, status: "ready" };
    expect(render(ready, "guest")).toContain("a sala fecha para os dois");
    expect(render(ready)).not.toContain("a sala fecha para os dois");
  });

  it("keeps confirming a finished match that went back to live", async () => {
    const html = render({ ...pair, status: "live" }, host, true);
    expect(html).toContain("O servidor está confirmando o placar");
    expect(html).toContain("pode ficar sem placar");
    expect(startButton(html)).toBeUndefined();
    const { unmount } = await mountScreen(element({ ...pair, status: "settling" }, "guest"));
    expect(onFinished).toHaveBeenCalledExactlyOnceWith(room.id);
    await unmount();
  });

  it.each([
    ["pt-BR", "Sem internet. O placar será confirmado"],
    ["en", "No internet. The score will be confirmed"],
    ["es", "Sin internet. El marcador se confirmará"],
  ])("says in %s that a finished match waits for the internet", async (lang, words) => {
    Object.assign(view, { lang, online: false });
    settlement.failed = true;
    const finished = element({ ...pair, status: "live" }, host, true);
    const { container, unmount } = await mountScreen(finished);
    Object.assign(view, { lang: "pt-BR", online: true });
    settlement.failed = false;
    expect(container.textContent).toContain(words);
    const buttons = container.all((node) => node.nodeName === "BUTTON");
    // Leaving and copying the code: no retry that could only fail.
    expect(buttons.map((node) => Boolean(node.props["disabled"]))).toEqual([true, false]);
    const [link] = container.all((node) => node.nodeName === "A");
    expect(link?.attributes["href"]).toBe("/partida-rapida");
    await unmount();
  });

  it("does not say it is confirming while the match time is not over", () => {
    settlement.early = true;
    const html = render({ ...pair, status: "live" }, host, true);
    settlement.early = false;
    expect(html).toContain("O placar oficial sai quando o tempo da partida acabar.");
    expect(html).not.toContain("O servidor está confirmando");
  });

  it("offers another try, and the way out, when the score cannot be confirmed", async () => {
    settlement.failed = true;
    const finished = element({ ...pair, status: "live" }, host, true);
    const { container, unmount } = await mountScreen(finished);
    settlement.failed = false;
    const button = (words: string) =>
      container.all((node) => node.nodeName === "BUTTON" && node.textContent === words)[0]!;
    expect(container.textContent).toContain("Não foi possível confirmar o placar.");
    expect(button("Sair da sala").props["disabled"]).toBeFalsy();
    button("Tentar de novo").props["onClick"]!();
    expect(settlement.retry).toHaveBeenCalledOnce();
    await unmount();
  });
});
