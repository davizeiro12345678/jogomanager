import { useEffect, useState } from "react";
import { ceremonyMode, storeCeremonyMode, type CeremonyMode } from "@/game/ceremony-prefs";
import { useT } from "@/i18n/provider";

export function CeremonyOptions() {
  const { lang } = useT();
  const [mode, setMode] = useState<CeremonyMode>("short");
  useEffect(() => setMode(ceremonyMode()), []);
  const labels = lang.startsWith("en")
    ? ["Match opening", "Short · 6.5 s", "Full", "Off"]
    : lang.startsWith("es")
      ? ["Apertura del partido", "Corta · 6,5 s", "Completa", "Desactivada"]
      : ["Entrada em campo", "Curta · 6,5 s", "Completa", "Desativada"];
  return (
    <fieldset className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-border/60 surface-card p-5">
      <legend className="px-2 font-display uppercase">{labels[0]}</legend>
      {(["short", "full", "off"] as const).map((id, i) => (
        <label
          key={id}
          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border px-4 has-checked:border-primary has-checked:bg-primary/10"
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
          {labels[i + 1]}
        </label>
      ))}
    </fieldset>
  );
}
