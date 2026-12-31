import type { CareerState } from "@/game/types";
import type { SandboxPageText } from "@/i18n/pages/sandbox";

/** What every tab of the free-play page receives. */
export interface PanelProps {
  career: CareerState;
  text: SandboxPageText;
  /** A save or a simulation is on its way: presses wait, and keep the focus. */
  locked: boolean;
  /** Keeps the change and says so; false when the save was refused. */
  change: (next: CareerState) => boolean;
}

export const RIVALS = [
  [-12, "rival_n12"],
  [-6, "rival_n6"],
  [0, "rival_0"],
  [6, "rival_6"],
  [12, "rival_12"],
] as const;
