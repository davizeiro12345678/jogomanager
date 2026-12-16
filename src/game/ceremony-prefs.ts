// Preferência de exibição da cerimônia pré-jogo (manager3d.ceremony).

export type CeremonyMode = "complete" | "short" | "off";

const CEREMONY_KEY = "manager3d.ceremony";
let sessionMode: CeremonyMode = "complete";

export function getCeremonyMode(): CeremonyMode {
  try {
    const raw = localStorage.getItem(CEREMONY_KEY);
    if (raw === "short") return "short";
    if (raw === "off") return "off";
    if (raw === "complete" || raw === "on") return "complete";
    return sessionMode;
  } catch {
    return sessionMode;
  }
}

export function storeCeremonyMode(mode: CeremonyMode): void {
  sessionMode = mode;
  try {
    localStorage.setItem(CEREMONY_KEY, mode);
  } catch {
    /* sem armazenamento: vale só para esta sessão */
  }
}

export function ceremonyEnabled(): boolean {
  return getCeremonyMode() !== "off";
}

export function storeCeremony(on: boolean) {
  storeCeremonyMode(on ? "complete" : "off");
}
