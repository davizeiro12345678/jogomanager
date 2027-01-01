import { toast } from "sonner";

import type { CareerState } from "@/game/types";
import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { useT } from "@/i18n/provider";

export interface CareerChange {
  /** Gives back the same career when the rules do not allow it. */
  apply: (career: CareerState) => CareerState;
  /** Said when the rules do not allow it. */
  refused: string;
}

/** Applies a change once. Gives back what stopped it, or null when it was kept. */
export function changeCareer(
  career: CareerState,
  { apply, refused }: CareerChange,
  update: (next: CareerState) => boolean,
  stillSaving: string,
): string | null {
  const next = apply(career);
  if (next === career) return refused;
  return update(next) ? null : stillSaving;
}

/**
 * The pressed button often leaves with its row (the player was sold): the focus
 * goes to the title of the block, by its id, instead of back to the top of the page.
 */
export function focusTitle(id: string): void {
  const block = document.getElementById(id);
  const title = block?.querySelector<HTMLElement>("h1, h2, summary") ?? block;
  if (!title) return;
  if (title.tagName !== "SUMMARY") title.tabIndex = -1;
  title.focus();
}

/** Keeps a change of the career, or says why it was not kept: a silent button looks broken. */
export function useAnnouncedUpdate(update: (next: CareerState) => boolean) {
  const { lang } = useT();
  return (next: CareerState): boolean => {
    if (update(next)) return true;
    toast.error(careerScreenMessages(lang).stillSaving);
    return false;
  };
}

/** For what has no way back in the game, after the player said yes. True when it was done. */
export function useCareerChange(update: (next: CareerState) => boolean) {
  const { lang } = useT();
  return (
    career: CareerState,
    change: CareerChange & { done?: string | undefined; focus?: string | undefined },
  ): boolean => {
    const problem = changeCareer(career, change, update, careerScreenMessages(lang).stillSaving);
    if (problem !== null) {
      toast.error(problem);
      return false;
    }
    if (change.done) toast.success(change.done);
    if (change.focus) focusTitle(change.focus);
    return true;
  };
}
