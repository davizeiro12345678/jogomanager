import type { Speaker } from "@/content/cutscenes";

export interface CinematicSetProps {
  primary: string;
  secondary: string;
  /** Shirt of the other team, when the scene belongs to a match. */
  rival?: string | undefined;
  speaker: Speaker | null;
  festive?: boolean;
  training?: boolean;
}
