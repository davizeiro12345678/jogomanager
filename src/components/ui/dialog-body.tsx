import type { HTMLAttributes } from "react";

import { type ContentState, StatePanel } from "@/components/ui/content-state";

/**
 * The window keeps its title and close button while the body waits or fails.
 * Apart from dialog.tsx, so windows without those states do not download them.
 */
export function DialogBody({
  state,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { state?: ContentState | undefined }) {
  return <div {...props}>{state ? <StatePanel state={state} /> : children}</div>;
}
