// Preferência "não mostrar mais" da cerimônia pré-jogo (manager3d.ceremony).

const CEREMONY_KEY = "manager3d.ceremony";

export type CeremonyMode = "short" | "full" | "off";
export function ceremonyMode(): CeremonyMode {
  try {
    const raw = localStorage.getItem(CEREMONY_KEY);
    if (raw === "on" || raw === "full") return "full";
    if (raw === "off") return "off";
    if (raw === null && localStorage.getItem("manager3d.prematchIntro") === "off") return "off";
  } catch {
    return "short";
  }
  return "short";
}
export function storeCeremonyMode(mode: CeremonyMode) {
  try {
    localStorage.setItem(CEREMONY_KEY, mode);
    if (mode === "full") localStorage.setItem("manager3d.prematchIntro", "on");
  } catch {
    /* session only */
  }
}

export function ceremonyEnabled(): boolean {
  try {
    return localStorage.getItem(CEREMONY_KEY) !== "off";
  } catch {
    return true;
  }
}

export function storeCeremony(on: boolean) {
  try {
    localStorage.setItem(CEREMONY_KEY, on ? "on" : "off");
  } catch {
    /* sem armazenamento: vale só para esta sessão */
  }
}
