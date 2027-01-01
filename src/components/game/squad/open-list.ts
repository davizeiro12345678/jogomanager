import type { KeyboardEvent } from "react";

const isOpen = (list: HTMLSelectElement) => {
  try {
    return list.matches(":open");
  } catch {
    return false;
  }
};

/**
 * For a list that acts as soon as something is chosen. On Windows and Linux an
 * arrow or a letter pressed on a closed list already chooses, so looking at the
 * names would swap the first one. Those keys open the list instead, and only
 * Enter or a tap decides.
 */
export function openInsteadOfChoosing(event: KeyboardEvent<HTMLSelectElement>) {
  const { key, currentTarget: list } = event;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const chooses = /^(Arrow|Page|Home$|End$)/.test(key) || (key.length === 1 && key !== " ");
  if (!chooses || typeof list.showPicker !== "function" || isOpen(list)) return;
  event.preventDefault();
  list.showPicker();
}
