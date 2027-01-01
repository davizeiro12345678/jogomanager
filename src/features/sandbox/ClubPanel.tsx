import { useId, useState } from "react";

import { AskFirst } from "@/components/game/AskFirst";
import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { SectionCard } from "@/components/game/screen-parts";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { CLUBS, LEAGUES } from "@/game/data/leagues";
import { operatingPlanFor } from "@/game/finance-forecast";
import { leagueClubIds } from "@/game/league-clubs";
import * as sandbox from "@/game/sandbox";
import type { OperatingPlan, Staff } from "@/game/types";
import { fillMessage } from "@/i18n/feature-messages";
import { type PanelProps, RIVALS } from "./panel";
import { ClubPick, NumberEntry } from "./parts";

const ROLES = ["assistente", "preparador", "medico", "olheiro"] as const satisfies (keyof Staff)[];
const AREAS = [
  "academy",
  "medical",
  "scouting",
  "commercial",
] as const satisfies (keyof OperatingPlan)[];

export function ClubPanel({ career, text, locked, change }: PanelProps) {
  const safeId = useId();
  const [pick, setPick] = useState(() => ({
    leagueId: career.leagueId,
    clubId: leagueClubIds(career).find((id) => id !== career.clubId) ?? "",
  }));
  const plan = operatingPlanFor(career);
  const level = (label: string, value: number, top: number, onPick: (n: number) => void) => (
    <Field key={label} label={label}>
      <NativeSelect
        value={value}
        onChange={(event) => {
          if (!locked) onPick(Number(event.target.value));
        }}
      >
        {Array.from({ length: top + 1 }, (_, n) => (
          <option key={n} value={n}>
            {fillMessage(text.level, { n })}
          </option>
        ))}
      </NativeSelect>
    </Field>
  );
  const club = CLUBS[pick.clubId];

  return (
    <div className="file-stack">
      <SectionCard title={text.rival}>
        <div className="grid gap-4">
          <ChoiceGroup
            compact
            locked={locked}
            label={text.rivalHint}
            value={career.sandbox?.rival}
            onChange={(rival) => change(sandbox.setRival(career, rival))}
            options={RIVALS.map(([value, key]) => ({ value, title: text[key] }))}
          />
          <div className="flex items-center justify-between gap-4">
            <label htmlFor={safeId} className="min-w-0 cursor-pointer text-sm font-semibold">
              {text.safe}
              <span className="block font-normal text-muted-foreground">{text.safeHint}</span>
            </label>
            <Switch
              id={safeId}
              checked={career.sandbox?.safe ?? false}
              aria-disabled={locked || undefined}
              onCheckedChange={(safe) => {
                if (!locked) change(sandbox.setSafe(career, safe));
              }}
            />
          </div>
        </div>
      </SectionCard>
      <SectionCard title={text.moneyTitle}>
        <NumberEntry
          key={career.finances.budget}
          label={text.money}
          value={career.finances.budget}
          min={0}
          max={sandbox.MONEY_MAX}
          step={0.1}
          locked={locked}
          text={text}
          onApply={(value) => change(sandbox.setMoney(career, value))}
        />
      </SectionCard>
      <SectionCard title={text.buildTitle}>
        <div className="grid gap-6">
          <div className="creation-pair">
            <NumberEntry
              key={career.capacity}
              label={text.capacity}
              value={career.capacity}
              min={sandbox.CAPACITY.min}
              max={sandbox.CAPACITY.max}
              locked={locked}
              text={text}
              onApply={(capacity) => change(sandbox.setFacilities(career, { capacity }))}
            />
            {level(text.stadium, career.stadiumUpgrades ?? 0, 5, (stadiumUpgrades) =>
              change(sandbox.setFacilities(career, { stadiumUpgrades })),
            )}
          </div>
          <h3>{text.staff}</h3>
          <div className="creation-pair">
            {ROLES.map((role) =>
              level(text[`staff_${role}`], career.staff[role], 5, (n) =>
                change(sandbox.setFacilities(career, { staff: { ...career.staff, [role]: n } })),
              ),
            )}
          </div>
          <h3>{text.plan}</h3>
          <div className="creation-pair">
            {AREAS.map((area) =>
              level(text[`plan_${area}`], plan[area], 3, (n) =>
                change(sandbox.setFacilities(career, { operatingPlan: { ...plan, [area]: n } })),
              ),
            )}
          </div>
        </div>
      </SectionCard>
      <SectionCard title={text.jobTitle}>
        <div className="grid gap-4">
          <p className="file-note">{career.sacked ? text.sacked : text.jobHint}</p>
          <ClubPick
            leagues={LEAGUES}
            {...pick}
            clubIds={(id) => leagueClubIds(career, id).filter((each) => each !== career.clubId)}
            text={text}
            onChange={(leagueId, clubId) => setPick({ leagueId, clubId })}
          />
          {club ? (
            <div className="flex">
              <AskFirst
                variant="outline"
                yesVariant="default"
                label={text.take}
                question={fillMessage(text.takeAsk, { club: club.name })}
                yes={text.yes}
                no={text.no}
                disabled={locked}
                onYes={() => change(sandbox.takeAnyClub(career, pick.clubId))}
              />
            </div>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}
