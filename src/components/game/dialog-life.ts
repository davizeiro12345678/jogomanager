import { useState } from "react";

/**
 * For a dialog that a page opens without a trigger of its own.
 *
 * It leaves with its exit motion before the page removes it: gone at once, the second tap of a
 * double tap would land on the list behind it. Then the focus goes back to the button that
 * opened it, or to the page content when that button is gone (the player was sold).
 */
export function useDialogLife(onClose: () => void) {
  const [open, setOpen] = useState(true);
  const [opener] = useState(() =>
    typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null),
  );
  return {
    /** False while it leaves: its buttons must do nothing by then. */
    open,
    close: () => setOpen(false),
    onOpenChange: (next: boolean) => setOpen(next),
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      const back = opener?.isConnected && opener !== document.body;
      (back ? opener : document.getElementById("career-content"))?.focus();
      onClose();
    },
  };
}
