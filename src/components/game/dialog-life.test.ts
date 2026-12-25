import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { useDialogLife } from "./dialog-life";

afterEach(() => void vi.unstubAllGlobals());

/** Opens the dialog from a button, closes it and says where the focus went. */
function focusAfterClosing(row: { connected: boolean; leaving: boolean }) {
  const went: string[] = [];
  const opener = {
    isConnected: true,
    closest: () => (row.leaving ? {} : null),
    focus: () => went.push("opener"),
  };
  const content = { focus: () => went.push("content") };
  vi.stubGlobal("document", {
    activeElement: opener,
    body: {},
    getElementById: (id: string) => (id === "career-content" ? content : null),
  });
  const onClose = vi.fn();
  let life!: ReturnType<typeof useDialogLife>;
  renderToStaticMarkup(
    createElement(() => {
      life = useDialogLife(onClose);
      return null;
    }),
  );
  opener.isConnected = row.connected;
  life.onCloseAutoFocus({ preventDefault: () => undefined } as Event);
  expect(onClose).toHaveBeenCalledOnce();
  return went;
}

it.each([
  ["back to the button that opened it", { connected: true, leaving: false }, "opener"],
  ["to the page when that button is gone", { connected: false, leaving: false }, "content"],
  ["to the page while its row is on the way out", { connected: true, leaving: true }, "content"],
])("the focus goes %s", (_, row, where) => {
  expect(focusAfterClosing(row)).toEqual([where]);
});
