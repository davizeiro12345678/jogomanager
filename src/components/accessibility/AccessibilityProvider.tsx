import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { Context } from "@/hooks/useAccessibility";
import {
  ACCESSIBILITY_STORAGE_KEY,
  DEFAULT_ACCESSIBILITY,
  parseAccessibility,
  type AccessibilityPreferences,
} from "@/lib/accessibility-preferences";

export function AccessibilityProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<AccessibilityPreferences>({
    ...DEFAULT_ACCESSIBILITY,
  });
  const [ready, setReady] = useState(false);
  const [systemReduced, setSystemReduced] = useState(false);
  useEffect(() => {
    try {
      setPreferences(
        parseAccessibility(JSON.parse(localStorage.getItem(ACCESSIBILITY_STORAGE_KEY) ?? "null")),
      );
    } catch {
      /* Keep usable defaults. */
    }
    setReady(true);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setSystemReduced(media.matches);
    read();
    media.addEventListener("change", read);
    const sync = (e: StorageEvent) => {
      if (e.key !== ACCESSIBILITY_STORAGE_KEY) return;
      try {
        setPreferences(parseAccessibility(JSON.parse(e.newValue ?? "null")));
      } catch {
        /* Ignore invalid storage. */
      }
    };
    window.addEventListener("storage", sync);
    return () => {
      media.removeEventListener("change", read);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const reducedMotion =
    preferences.motion === "reduced" || (preferences.motion === "system" && systemReduced);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset["textSize"] = preferences.textSize;
    root.dataset["contrast"] = preferences.contrast;
    // Until the choices are read, the system's own setting rules in the stylesheet.
    if (ready) root.dataset["motion"] = reducedMotion ? "reduced" : "full";
    root.dataset["readingSpace"] = String(preferences.readingSpace);
    if (ready)
      try {
        localStorage.setItem(ACCESSIBILITY_STORAGE_KEY, JSON.stringify(preferences));
      } catch {
        /* Session preferences still work. */
      }
  }, [preferences, ready, reducedMotion]);
  const update = useCallback(
    (patch: Partial<AccessibilityPreferences>) =>
      setPreferences((prev) => parseAccessibility({ ...prev, ...patch })),
    [],
  );
  // Only what the reading window shows: the voice of the match has its own controls.
  const reset = useCallback(() => {
    const { textSize, contrast, motion, readingSpace } = DEFAULT_ACCESSIBILITY;
    setPreferences((prev) => ({ ...prev, textSize, contrast, motion, readingSpace }));
  }, []);
  const value = useMemo(
    () => ({ preferences, reducedMotion, update, reset }),
    [preferences, reducedMotion, update, reset],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
