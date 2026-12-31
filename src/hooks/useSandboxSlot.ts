import { useSyncExternalStore } from "react";

import { isSandboxSlot } from "@/lib/career-slot";

/** Changing the slot reloads the page, so there is nothing to listen to. */
const never = () => () => undefined;

/** Whether this tab is in free play, with or without a career. The server never knows. */
export const useSandboxSlot = () => useSyncExternalStore(never, isSandboxSlot, () => false);
