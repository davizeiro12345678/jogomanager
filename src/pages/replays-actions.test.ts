import { beforeEach, expect, it, vi } from "vitest";

import { mount, press, settled, textOf, type Drawn } from "@/components/game/mounted.testing";

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@tanstack/react-router", () => ({ Link: "a" }));
vi.mock("@/hooks/useCareer", () => ({ useCareer: () => ({ career: null, settling: null }) }));
vi.mock("@/components/game/GameShell", () => ({ GameShell: "main" }));
vi.mock("@/components/game/LazyStadium", () => ({ Stadium3D: () => null }));
vi.mock("@/game/device", () => ({ detectQuality: () => "baixa" }));
const store = vi.hoisted(() => ({ delete: vi.fn(), list: vi.fn(), record: vi.fn() }));
vi.mock("@/game/replay", () => ({ deleteReplay: store.delete, listReplays: store.list }));
vi.mock("@/game/replay-player", () => ({
  canExportVideo: () => true,
  recordCanvas: store.record,
  replayCutAt: () => null,
  ReplaySim: class {},
}));

import { AlertDialogAction, AlertDialogContent } from "@/components/ui/alert-dialog";
import { replayMessages } from "@/i18n/replay-messages";
import { ReplaysPage } from "./replays";

const words = replayMessages("pt-BR");
const body = { name: "body", isConnected: true };
const page = { activeElement: body as { name: string }, body, getElementById: () => null };
const place = (name: string) => {
  const element = {
    name,
    isConnected: true,
    closest: () => null,
    focus: () => void (page.activeElement = element),
  };
  return element;
};
const byLabel = (drawn: Drawn[], label: string) =>
  drawn.find((node) => node.props["aria-label"] === label);
const byText = (drawn: Drawn[], text: string) =>
  drawn.find((node) => node.props["onClick"] && textOf(node).trim() === text);

/** The refs of the page, and the focus that falls when its button leaves. */
function commit(drawn: Drawn[]) {
  for (const { type, props } of drawn) {
    const name = props["aria-label"] as string;
    if (typeof props["ref"] === "function" && name)
      (props["ref"] as (at: unknown) => void)(place(name));
    if (type === "h1" && props["ref"]) (props["ref"] as { current: unknown }).current = place("h1");
  }
  const { name } = page.activeElement;
  if (name !== "body" && name !== "h1" && !byLabel(drawn, name)) page.activeElement = body;
}

beforeEach(() => {
  vi.clearAllMocks();
  page.activeElement = body;
  vi.stubGlobal("document", page);
  store.list.mockResolvedValue(
    ["a", "b"].map((id) => ({ id, title: `Jogo ${id}`, createdAt: 0, frames: [] })),
  );
});

/** Asks to delete one replay, says yes and lets the dialog finish leaving. */
async function remove(draw: () => Drawn[], title: string, done: () => Promise<void>) {
  store.delete.mockImplementationOnce(done);
  place(`Apagar ${title}`).focus();
  press(byLabel(draw(), `Apagar ${title}`));
  const dialog = draw().find((node) => node.props["onConfirm"])!;
  const ask = mount(dialog.type, dialog.props);
  press(ask().find((node) => node.type === AlertDialogAction));
  draw();
  const content = ask().find((node) => node.type === AlertDialogContent)!;
  (content.props["onCloseAutoFocus"] as (event: unknown) => void)({ preventDefault() {} });
  draw();
  await settled();
  draw();
}

it.each([
  ["at once", async () => undefined],
  ["slowly", () => new Promise<void>((resolve) => setTimeout(resolve, 5))],
])("keeps the focus in the list when a replay is deleted %s", async (_, done) => {
  const draw = mount(ReplaysPage, {}, commit);
  draw();
  await settled();
  await remove(draw, "Jogo a", done);
  await vi.waitFor(() => {
    draw();
    expect(page.activeElement.name).toBe("Assistir Jogo b");
  });
  await remove(draw, "Jogo b", done);
  await vi.waitFor(() => {
    draw();
    expect(page.activeElement.name).toBe("h1");
  });
});

it.each([
  ["video/mp4", "jogo-a.mp4"],
  ["video/webm;codecs=vp9", "jogo-a.webm"],
])("a double click stops one recording and starts no other (%s)", async (type, file) => {
  vi.useFakeTimers();
  const link = { click: vi.fn(), download: "" };
  Object.assign(page, { createElement: () => link });
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x");
  store.record.mockImplementation(() => ({
    stop: () => new Promise((resolve) => setTimeout(() => resolve({ type }), 100)),
  }));
  const list = mount(ReplaysPage, {}, commit);
  list();
  await vi.advanceTimersByTimeAsync(0);
  press(byLabel(list(), "Assistir Jogo a"));
  const player = list().find((node) => node.props["replay"] && node.props["onClose"])!;
  const draw = mount(player.type, player.props, (drawn) => {
    const pitch = drawn.find(({ type, props }) => type === "div" && props["ref"])!;
    (pitch.props["ref"] as { current: unknown }).current = { querySelector: () => ({}) };
  });
  press(byText(draw(), words.record));
  press(byText(draw(), words.stopRecord));
  await vi.advanceTimersByTimeAsync(50);
  press(byText(draw(), words.stopRecord));
  // The second click can also come just after the file is ready.
  await vi.advanceTimersByTimeAsync(60);
  const late = byText(draw(), words.stopRecord) ?? byText(draw(), words.record);
  expect(late!.props["aria-disabled"]).toBe(true);
  press(late);
  await vi.advanceTimersByTimeAsync(1000);
  expect(store.record).toHaveBeenCalledOnce();
  expect(link).toMatchObject({ download: file });
  expect(link.click).toHaveBeenCalledOnce();
  expect(byText(draw(), words.record)!.props["aria-disabled"]).toBeFalsy();
  vi.useRealTimers();
});
