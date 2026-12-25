import { Check, Clapperboard, Gauge, Monitor, Sparkles, Zap } from "lucide-react";

import { SectionCard } from "@/components/game/screen-kit";
import {
  activeGraphicsPreset,
  GRAPHICS_PRESETS,
  graphicsPresetPatch,
  type GraphicsPresetId,
} from "@/game/graphics-presets";
import { setVisual, useVisual } from "@/game/visual-settings";
import { graphicsPresetMessages } from "@/i18n/graphics-preset-messages";
import { useT } from "@/i18n/provider";

const ICONS: Record<GraphicsPresetId, typeof Gauge> = {
  performance: Gauge,
  balanced: Monitor,
  broadcast: Clapperboard,
  performance120: Zap,
  cinema: Sparkles,
};

export function GraphicsPresets() {
  const words = graphicsPresetMessages(useT().lang);
  const active = activeGraphicsPreset(useVisual());
  return (
    <SectionCard title={words.title}>
      <p className="text-sm text-muted-foreground">
        {words.hint} {active ? null : <strong>{words.custom}.</strong>}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {GRAPHICS_PRESETS.map(({ id }) => {
          const Icon = ICONS[id];
          const selected = active === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => setVisual(graphicsPresetPatch(id))}
              className={`rounded-xl border p-4 text-start text-sm ${
                selected
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-input hover:bg-secondary"
              }`}
            >
              <span className="flex items-center gap-2 font-semibold">
                <Icon
                  size={20}
                  aria-hidden="true"
                  className={selected ? "text-primary" : "text-muted-foreground"}
                />
                {words[id]}
                {selected ? (
                  <Check size={16} className="ms-auto text-primary" aria-hidden="true" />
                ) : null}
              </span>
              <span className="mt-2 block text-muted-foreground">{words[`about_${id}`]}</span>
            </button>
          );
        })}
      </div>
    </SectionCard>
  );
}
