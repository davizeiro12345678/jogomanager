import { describe, expect, it } from "vitest";

import { FORMATIONS } from "@/game/formations";
import { placeName, tacticsMessages } from "@/i18n/tactics-messages";
import { tacticsSyncMessage } from "./tactics-sync";

describe("tactics save feedback", () => {
  const words = tacticsMessages("pt-BR");

  it("prioritizes the active save operation", () => {
    expect(tacticsSyncMessage("synced", true, words)).toBe("Salvando…");
  });

  it("distinguishes local, cloud, pending and offline states", () => {
    expect(tacticsSyncMessage("local", false, words)).toBe("Salvo neste aparelho.");
    expect(tacticsSyncMessage("syncing", false, words)).toBe("Enviando para a nuvem…");
    expect(tacticsSyncMessage("synced", false, words)).toBe("Salvo na nuvem.");
    expect(tacticsSyncMessage("pending", false, words)).toBe(
      "Salvo neste aparelho. Falta enviar para a nuvem.",
    );
    expect(tacticsSyncMessage("offline", false, words)).toBe(
      "Salvo neste aparelho. Vai para a nuvem quando a conexão voltar.",
    );
  });
});

describe("places on the pitch", () => {
  const places = [
    ...new Set(
      Object.values(FORMATIONS)
        .flat()
        .map((slot) => slot.label),
    ),
  ];

  it("have an English and a Spanish name of up to three letters", () => {
    for (const place of places) {
      expect(placeName(place, "en"), place).toMatch(/^[A-Z]{2,3}$/);
      expect(placeName(place, "es"), place).toMatch(/^[A-Z]{2,3}$/);
    }
    expect(placeName("ZAG", "en")).toBe("CB");
    expect(placeName("GOL", "es")).toBe("POR");
    expect(placeName("ZAG", "pt")).toBe("ZAG");
  });
});
