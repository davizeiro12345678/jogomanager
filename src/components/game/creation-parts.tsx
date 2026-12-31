/**
 * The controls shared by the three creation flows (manager, club and athlete)
 * and by the editor: a group of choices and the league list. The slider they use
 * is the one of the whole game, in RangeField.tsx.
 */
import { Check } from "lucide-react";
import { type ReactNode, useId, useMemo } from "react";

import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import type { League } from "@/game/types";
import { leaguePickerMessages } from "@/i18n/league-picker-messages";
import { useT } from "@/i18n/provider";
import { leagueOptionGroups } from "@/lib/league-options";
import { leaguesByCountry } from "./league-picker";
import "./creation-steps.css";

export type Choice<T extends string | number> = {
  id: T;
  label: string;
  /** What the choice changes; a group with hints is drawn as cards. */
  hint?: string;
  /** Drawn as a round sample, with the label read aloud. */
  color?: string;
  icon?: ReactNode;
};

/** One choice out of a few, all of them visible. */
export function Chips<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T | null;
  options: readonly Choice<T>[];
  onChange: (value: T) => void;
  label: string;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="choices">
      <p id={id}>{label}</p>
      <div data-cards={options.some((option) => option.hint) || undefined}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={value === option.id}
            aria-label={option.color ? option.label : undefined}
            title={option.color ? option.label : undefined}
            className={option.color ? "choice-color" : "choice"}
            style={option.color ? { backgroundColor: option.color } : undefined}
            onClick={() => onChange(option.id)}
          >
            {option.color ? (
              value === option.id && <Check aria-hidden="true" size={18} strokeWidth={3} />
            ) : (
              <>
                {option.icon}
                <span>
                  {option.label}
                  {option.hint ? <small>{option.hint}</small> : null}
                </span>
              </>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The options of a league list: country beside the name, men and women apart. */
export function LeagueOptions({
  leagues,
}: {
  leagues: readonly Pick<League, "id" | "name" | "country">[];
}) {
  const { lang } = useT();
  const groups = useMemo(() => leagueOptionGroups(leagues, lang), [leagues, lang]);
  return groups.map((group) => (
    <optgroup key={group.label} label={group.label}>
      {group.leagues.map((league) => (
        <option key={league.id} value={league.id}>
          {league.label}
        </option>
      ))}
    </optgroup>
  ));
}

/** The country first, then its leagues by division: one list would have hundreds of names. */
export function LeagueField({
  label,
  hint,
  leagues,
  value,
  onValueChange,
  className,
}: {
  label: string;
  hint?: string;
  leagues: readonly Pick<League, "id" | "name" | "country">[];
  value: string;
  onValueChange: (leagueId: string) => void;
  className?: string;
}) {
  const { lang } = useT();
  const words = leaguePickerMessages(lang);
  const countries = useMemo(() => leaguesByCountry(leagues, lang), [leagues, lang]);
  const country = countries.find(({ groups }) =>
    groups.some((group) => group.leagues.some(({ id }) => id === value)),
  );
  const extra = className ? { className } : {};
  return (
    <>
      {countries.length > 1 || !country ? (
        <Field label={words.country} {...extra}>
          <NativeSelect
            // A page can ask for two leagues, and each has its own country.
            aria-label={`${words.country}: ${label}`}
            value={country?.key ?? ""}
            onChange={(event) => {
              const next = countries.find(({ key }) => key === event.target.value);
              const first = next?.groups[0]?.leagues[0];
              if (first) onValueChange(first.id);
            }}
          >
            {country ? null : <option value="" />}
            {countries.map(({ key, label: name }) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      ) : null}
      <Field label={label} {...(hint ? { hint } : {})} {...extra}>
        <NativeSelect value={value} onChange={(event) => onValueChange(event.target.value)}>
          {/* A league of an old save may no longer be offered; it is still the current one. */}
          {country ? null : <option value={value}>{value}</option>}
          {country?.groups.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.leagues.map((league) => (
                <option key={league.id} value={league.id}>
                  {league.label}
                </option>
              ))}
            </optgroup>
          ))}
        </NativeSelect>
      </Field>
    </>
  );
}
