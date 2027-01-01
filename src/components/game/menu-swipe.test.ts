import { beforeEach, expect, it, vi } from "vitest";

import { MENU_SWIPE } from "./menu-swipe";

type Handler = (event: object) => void;

/** The menu's swipe on a computer that has both a mouse and a touch screen. */
async function menu() {
  const { Controller } = await import("@use-gesture/core");
  const { dragAction, registerAction } = await import("@use-gesture/core/actions");
  registerAction(dragAction);
  const controller = new Controller({ drag: () => undefined });
  controller.applyHandlers({ drag: () => undefined });
  controller.applyConfig({ ...MENU_SWIPE } as object, "drag");
  return controller.bind() as unknown as Record<string, Handler>;
}
const target = { setPointerCapture: () => undefined, hasPointerCapture: () => false };
const at = (clientX: number, more: object = {}) => ({
  pointerId: 1,
  pointerType: "mouse",
  isPrimary: true,
  button: 0,
  buttons: 1,
  detail: 1,
  clientX,
  clientY: 0,
  timeStamp: clientX + 1,
  target,
  currentTarget: target,
  preventDefault: vi.fn(),
  stopPropagation: vi.fn(),
  ...more,
});

beforeEach(() => {
  vi.resetModules();
  const listen = { addEventListener: () => undefined, removeEventListener: () => undefined };
  const page = { ...listen, createElement: () => ({}), exitPointerLock: () => undefined };
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", {
    ...listen,
    document: page,
    navigator: { maxTouchPoints: 5 },
    ontouchstart: null,
    onpointerdown: null,
    setTimeout,
    clearTimeout,
  });
  return () => vi.unstubAllGlobals();
});

it("lets the mouse press a link of the menu on a touch screen", async () => {
  const on = await menu();
  const press = at(20);
  on["onPointerDown"]?.(press);
  on["onPointerUp"]?.(at(20, { buttons: 0 }));
  const click = at(20);
  on["onClickCapture"]!(click);
  expect(click.preventDefault).not.toHaveBeenCalled();
});
