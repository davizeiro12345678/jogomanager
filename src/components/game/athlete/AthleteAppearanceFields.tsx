import { Chips } from "@/components/game/creation-parts";
import { ATHLETE_HAIR_COLORS, ATHLETE_SKIN_TONES } from "@/game/player-career/appearance";
import type { Appearance } from "@/game/player-career/types";
import type { AthleteCreationText } from "@/i18n/athlete-creation-messages";
import { fillMessage } from "@/i18n/feature-messages";

const HAIR = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const HAIR_COLOR = [0, 1, 2, 3, 4] as const;
const BEARD = [0, 1, 2, 3] as const;

export function AthleteAppearanceFields({
  look,
  text,
  onChange,
}: {
  look: Appearance;
  text: AthleteCreationText;
  onChange: (patch: Partial<Appearance>) => void;
}) {
  return (
    <>
      <Chips
        label={text.skin}
        value={look.skin}
        onChange={(skin) => onChange({ skin })}
        options={ATHLETE_SKIN_TONES.map((color, id) => ({
          id,
          color,
          label: fillMessage(text.skinTone, { n: id + 1 }),
        }))}
      />
      <Chips
        label={text.hair}
        value={look.hair}
        onChange={(hair) => onChange({ hair })}
        options={HAIR.map((id) => ({ id, label: text[`hair${id}`] }))}
      />
      <Chips
        label={text.hairColor}
        value={look.hairColor}
        onChange={(hairColor) => onChange({ hairColor })}
        options={HAIR_COLOR.map((id) => ({
          id,
          color: ATHLETE_HAIR_COLORS[id],
          label: text[`hairColor${id}`],
        }))}
      />
      <Chips
        label={text.beard}
        value={look.beard}
        onChange={(beard) => onChange({ beard })}
        options={BEARD.map((id) => ({ id, label: text[`beard${id}`] }))}
      />
    </>
  );
}
