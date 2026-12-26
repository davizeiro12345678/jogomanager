import { useEffect, useState } from "react";
import { ceremonyMode, storeCeremonyMode, type CeremonyMode } from "@/game/ceremony-prefs";
import { SectionCard } from "@/components/game/screen-kit";
import { featureMessages } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";

const LABELS = {
  pt: {
    title: "Entrada em campo",
    hint: "O que aparece antes de a bola rolar.",
    short: "Curta · 6,5 s",
    full: "Completa",
    off: "Desativada",
  },
  en: {
    title: "Match opening",
    hint: "What is shown before kick-off.",
    short: "Short · 6.5 s",
    full: "Full",
    off: "Off",
  },
  es: {
    title: "Apertura del partido",
    hint: "Lo que aparece antes de que ruede el balón.",
    short: "Corta · 6,5 s",
    full: "Completa",
    off: "Desactivada",
  },
};

export function CeremonyOptions() {
  const { lang } = useT();
  const [mode, setMode] = useState<CeremonyMode>("short");
  useEffect(() => setMode(ceremonyMode()), []);
  const labels = featureMessages(lang, LABELS);
  return (
    <SectionCard title={labels.title} className="mb-6">
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-3 text-sm text-muted-foreground">{labels.hint}</legend>
        {(["short", "full", "off"] as const).map((id) => (
          <label
            key={id}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border px-4 text-sm has-checked:border-primary has-checked:bg-primary/10"
          >
            <input
              type="radio"
              name="ceremony"
              value={id}
              checked={mode === id}
              onChange={() => {
                setMode(id);
                storeCeremonyMode(id);
              }}
            />
            {labels[id]}
          </label>
        ))}
      </fieldset>
    </SectionCard>
  );
}
