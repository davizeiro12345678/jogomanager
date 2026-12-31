// Accept both historical encodings. The UI keeps its short/full/off values.
export type CeremonyMode = "short" | "full" | "off";
const CEREMONY_KEY = "manager3d.ceremony";
let sessionMode: CeremonyMode | undefined;

export function ceremonyMode(): CeremonyMode {
  try {
    const raw = localStorage.getItem(CEREMONY_KEY);
    if (raw === "on" || raw === "full" || raw === "complete") return "full";
    if (raw === "short" || raw === "off") return raw;
    if (localStorage.getItem("manager3d.prematchIntro") === "off") return "off";
    return "short";
  } catch {
    return sessionMode ?? "short";
  }
}

export function getCeremonyMode() {
  const mode = ceremonyMode();
  return mode === "full" ? "complete" : mode;
}
export function storeCeremonyMode(value: CeremonyMode | "complete") {
  const mode = value === "complete" ? "full" : value;
  sessionMode = mode;
  try {
    localStorage.setItem(CEREMONY_KEY, mode === "full" ? "complete" : mode);
    if (mode === "full") localStorage.setItem("manager3d.prematchIntro", "on");
  } catch {
    // Keep the selection for this tab when storage is unavailable.
  }
}
export function ceremonyEnabled() {
  return ceremonyMode() !== "off";
}
export function storeCeremony(enabled: boolean) {
  storeCeremonyMode(enabled ? "full" : "off");
}
