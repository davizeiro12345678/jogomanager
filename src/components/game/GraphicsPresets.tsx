import { Check, Clapperboard, Gauge, Monitor, Sparkles, Zap } from "lucide-react";

import {
  activeGraphicsPreset,
  GRAPHICS_PRESETS,
  graphicsPresetPatch,
  untouchedGraphics,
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

/** The one choice most people need: a finish that sets everything else. */
export function GraphicsPresets() {
  const words = graphicsPresetMessages(useT().lang);
  const visual = useVisual();
  const active = activeGraphicsPreset(visual);
  return (
    <section className="file-decision" aria-labelledby="graphics-preset">
      <div>
        <h2 id="graphics-preset">{words.title}</h2>
        <p>
          {words.hint}{" "}
          {active ? null : (
            <strong>{untouchedGraphics(visual) ? words.auto : words.custom}.</strong>
          )}
        </p>
      </div>
      <div className="col-span-full grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
        {GRAPHICS_PRESETS.map(({ id }) => {
          const Icon = ICONS[id];
          const selected = active === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => setVisual(graphicsPresetPatch(id))}
              className={`rounded-lg border p-3 text-start text-sm ${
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
              <span className="mt-1 block text-muted-foreground">{words[`about_${id}`]}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
