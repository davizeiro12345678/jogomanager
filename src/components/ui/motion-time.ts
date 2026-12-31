/**
 * The times of src/design-system.css for the few animations that a script has
 * to start. With less motion the tokens are practically zero, so whoever reads
 * them here respects the setting without asking about it.
 */
export function motionTime(name: "press" | "enter" | "exit" | "moment"): number {
  const written = getComputedStyle(document.documentElement).getPropertyValue(`--motion-${name}`);
  const amount = Number.parseFloat(written);
  if (!Number.isFinite(amount)) return 0;
  return written.trim().endsWith("ms") ? amount : amount * 1000;
}

export function motionEase(): string {
  return (
    getComputedStyle(document.documentElement).getPropertyValue("--motion-ease").trim() || "ease"
  );
}

/** Less motion was asked for: the change should simply be there. */
export const isStill = () => motionTime("enter") <= 1;
