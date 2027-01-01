import { type FormEvent, useState } from "react";

import { LeagueField } from "@/components/game/creation-parts";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { CLUBS } from "@/game/data/leagues";
import type { League } from "@/game/types";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import type { SandboxPageText } from "@/i18n/pages/sandbox";
import { useT } from "@/i18n/provider";
import { cn } from "@/lib/utils";

/** Waits without being disabled: a disabled button would lose the keyboard focus. */
export function WaitButton({
  locked,
  onClick,
  className,
  ...props
}: ButtonProps & { locked: boolean }) {
  return (
    <Button
      type="button"
      {...props}
      aria-disabled={locked || undefined}
      className={cn("aria-disabled:opacity-50", className)}
      onClick={(event) => {
        if (locked) event.preventDefault();
        else onClick?.(event);
      }}
    />
  );
}

/** A figure that is typed and then applied. Give it `key={value}` to follow the save. */
export function NumberEntry({
  label,
  value,
  min,
  max,
  step = 1,
  locked,
  text,
  onApply,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  locked: boolean;
  text: SandboxPageText;
  onApply: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const typed = draft.trim() === "" ? Number.NaN : Number(draft);
  const valid = typed >= min && typed <= max;
  const figure = new Intl.NumberFormat(featureMessageLanguage(useT().lang));
  const limits = fillMessage(text.range, { min: figure.format(min), max: figure.format(max) });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid && !locked) onApply(typed);
  };
  return (
    <form onSubmit={submit} noValidate className="grid gap-2">
      <Field label={label} {...(valid ? { hint: limits } : { error: limits })}>
        <Input
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
      </Field>
      <Button
        type="submit"
        variant="outline"
        className="justify-self-start aria-disabled:opacity-50"
        aria-disabled={locked || !valid || undefined}
      >
        {text.apply}
      </Button>
    </form>
  );
}

/** Any club of any league, as it stands in this career. */
export function ClubPick({
  leagues,
  leagueId,
  clubId,
  clubIds,
  text,
  label,
  onChange,
}: {
  leagues: readonly Pick<League, "id" | "name" | "country">[];
  leagueId: string;
  clubId: string;
  clubIds: (leagueId: string) => readonly string[];
  text: SandboxPageText;
  /** Names the pair when the page has two. */
  label?: string;
  onChange: (leagueId: string, clubId: string) => void;
}) {
  const ids = clubIds(leagueId);
  const named = (what: string) => (label ? `${label}: ${what.toLocaleLowerCase()}` : what);
  return (
    <div className="creation-pair">
      <LeagueField
        label={named(text.league)}
        leagues={leagues}
        value={leagueId}
        onValueChange={(next) => onChange(next, clubIds(next)[0] ?? "")}
      />
      <Field label={named(text.club)}>
        <NativeSelect value={clubId} onChange={(event) => onChange(leagueId, event.target.value)}>
          {ids.map((id) => (
            <option key={id} value={id}>
              {CLUBS[id]?.name ?? id}
            </option>
          ))}
        </NativeSelect>
      </Field>
    </div>
  );
}
