/**
 * The manager's look and profile, shared by "new manager" and "found a club".
 * Presentation only: each flow owns the values and their validation.
 */
import { Chips, RangeField } from "@/components/game/creation-parts";
import { HAIR_COLORS, MANAGER_SKINS } from "@/game/manager-look-options";
import { MANAGER_PERSONALITIES } from "@/game/manager-profile";
import type { ManagerAttributes, ManagerLook, ManagerPersonality } from "@/game/types";
import { fillMessage } from "@/i18n/feature-messages";
import type { ManagerCreationText } from "@/i18n/manager-creation-messages";
import { pointsLeft } from "@/lib/manager-points";

const ATTRIBUTES: (keyof ManagerAttributes)[] = ["attack", "defense", "market", "squad", "media"];
const PRESETS = [
  ["presetField", { attack: 8, defense: 8, market: 4, squad: 6, media: 4 }],
  ["presetDealer", { attack: 5, defense: 5, market: 9, squad: 6, media: 5 }],
  ["presetLeader", { attack: 5, defense: 6, market: 4, squad: 9, media: 6 }],
  ["presetEven", { attack: 6, defense: 6, market: 6, squad: 6, media: 6 }],
] as const;

export function ManagerLookFields({
  text,
  look,
  onChange,
}: {
  text: ManagerCreationText;
  look: ManagerLook;
  onChange: (look: ManagerLook) => void;
}) {
  const named = (key: "hair" | "beard" | "outfit", count: number) =>
    Array.from({ length: count }, (_, id) => ({
      id,
      label: text[`${key}${id}` as keyof ManagerCreationText],
    }));
  return (
    <>
      <Chips
        label={text.skin}
        value={look.skin}
        options={MANAGER_SKINS.map((color, id) => ({
          id,
          color,
          label: fillMessage(text.skinTone, { n: id + 1 }),
        }))}
        onChange={(skin) => onChange({ ...look, skin })}
      />
      <Chips
        label={text.hair}
        value={look.hair}
        options={named("hair", 7)}
        onChange={(hair) => onChange({ ...look, hair })}
      />
      <Chips
        label={text.hairColor}
        value={look.hairColor}
        options={HAIR_COLORS.map((color, index) => ({
          id: color,
          color,
          label: text[`hairColor${index}` as keyof ManagerCreationText],
        }))}
        onChange={(hairColor) => onChange({ ...look, hairColor })}
      />
      <Chips
        label={text.beard}
        value={look.beard}
        options={named("beard", 5)}
        onChange={(beard) => onChange({ ...look, beard })}
      />
      <Chips
        label={text.outfit}
        value={look.outfit}
        options={named("outfit", 3)}
        onChange={(outfit) => onChange({ ...look, outfit })}
      />
    </>
  );
}

export function ManagerProfileFields({
  text,
  personality,
  onPersonality,
  reputation,
  onReputation,
  attrs,
  onAttrs,
  budget = true,
}: {
  text: ManagerCreationText;
  personality: ManagerPersonality;
  onPersonality: (value: ManagerPersonality) => void;
  reputation: number;
  onReputation: (value: number) => void;
  attrs: ManagerAttributes;
  onAttrs: (value: ManagerAttributes) => void;
  /** "Found a club" has always let the skills go up freely; only "new manager" shares out points. */
  budget?: boolean;
}) {
  const left = pointsLeft(attrs);
  const preset = PRESETS.find(([, values]) =>
    ATTRIBUTES.every((key) => attrs[key] === values[key]),
  );
  return (
    <>
      <Chips
        label={text.personality}
        value={personality}
        options={MANAGER_PERSONALITIES.map((id) => ({
          id,
          label: text[id],
          hint: text[`${id}Hint`],
        }))}
        onChange={onPersonality}
      />
      <div>
        <RangeField
          label={text.reputation}
          output={fillMessage(text.reputationValue, { n: reputation })}
          min={1}
          max={5}
          value={reputation}
          onValueChange={onReputation}
        />
        <p className="creation-note">{text.reputationHint}</p>
      </div>
      <Chips
        label={text.skills}
        value={preset?.[0] ?? null}
        options={PRESETS.map(([id]) => ({ id, label: text[id] }))}
        onChange={(id) => onAttrs({ ...PRESETS.find(([name]) => name === id)![1] })}
      />
      {budget ? (
        <p role="status" className="creation-note">
          {left === 0
            ? text.pointsSpent
            : left === 1
              ? text.pointsLeftOne
              : fillMessage(text.pointsLeftMany, { n: left })}
        </p>
      ) : null}
      <div className="creation-ranges">
        {ATTRIBUTES.map((key) => (
          <RangeField
            key={key}
            label={text[key]}
            output={String(attrs[key])}
            min={1}
            max={10}
            value={attrs[key]}
            onValueChange={(value) => {
              const next = Math.max(1, Math.min(10, value));
              // A point has to be free before it can be spent.
              if (!budget || next - attrs[key] <= left) onAttrs({ ...attrs, [key]: next });
            }}
          />
        ))}
      </div>
    </>
  );
}
