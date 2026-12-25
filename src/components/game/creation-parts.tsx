/**
 * The controls shared by the three creation flows (manager, club and athlete)
 * and by the editor: a group of choices, a labelled range and the league list.
 */
import { Check } from "lucide-react";
import { type ComponentProps, type ReactNode, useId, useMemo } from "react";

import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import type { League } from "@/game/types";
import { useT } from "@/i18n/provider";
import { leagueOptionGroups } from "@/lib/league-options";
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

/** A slider that says its value in words, on the screen and aloud. */
export function RangeField({
  label,
  output,
  onValueChange,
  ...input
}: Omit<ComponentProps<"input">, "type" | "id" | "onChange"> & {
  label: string;
  output: string;
  onValueChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="range-field">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{output}</output>
      <input
        {...input}
        id={id}
        type="range"
        aria-valuetext={output}
        onChange={(event) => onValueChange(Number(event.target.value))}
      />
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
  return (
    <Field label={label} {...(hint ? { hint } : {})} {...(className ? { className } : {})}>
      <NativeSelect value={value} onChange={(event) => onValueChange(event.target.value)}>
        <LeagueOptions leagues={leagues} />
      </NativeSelect>
    </Field>
  );
}
