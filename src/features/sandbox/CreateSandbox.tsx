import { useMemo, useState } from "react";

import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { SectionCard } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import { ErrorPanel, SkeletonRows } from "@/components/ui/content-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { SandboxState } from "@/game/types";
import { useCareerStart } from "@/hooks/useCareerStart";
import { useMoreLeagues } from "@/hooks/useMoreLeagues";
import type { SandboxPageText } from "@/i18n/pages/sandbox";
import { newCareerLeagues } from "@/lib/new-career-catalog";
import { RIVALS } from "./panel";
import { ClubPick } from "./parts";

export function CreateSandbox({ text }: { text: SandboxPageText }) {
  const more = useMoreLeagues();
  if (more.state === "failed") return <ErrorPanel onRetry={more.retry} />;
  return more.state === "ready" ? <CreationForm text={text} /> : <SkeletonRows />;
}

function CreationForm({ text }: { text: SandboxPageText }) {
  const opening = useCareerStart();
  const [leagues] = useState(newCareerLeagues);
  const [pick, setPick] = useState(() => ({
    leagueId: leagues[0]!.id,
    clubId: leagues[0]!.clubs[0]!.id,
  }));
  const [name, setName] = useState("");
  const [rival, setRival] = useState<SandboxState["rival"]>(0);
  const clubs = useMemo(
    () => new Map(leagues.map((league) => [league.id, league.clubs.map((club) => club.id)])),
    [leagues],
  );

  const start = () =>
    void opening.start(({ initCareer, startWorldForNewCareer }) => {
      startWorldForNewCareer(pick.clubId);
      return {
        ...initCareer(pick.leagueId, pick.clubId, name.trim() || text.fallbackName),
        sandbox: { v: 1, rival, safe: true },
      };
    });

  return (
    <SectionCard title={text.newTitle}>
      <form
        className="grid gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          start();
        }}
      >
        <p className="file-note">{text.newIntro}</p>
        <ClubPick
          leagues={leagues}
          {...pick}
          clubIds={(id) => clubs.get(id) ?? []}
          text={text}
          onChange={(leagueId, clubId) => setPick({ leagueId, clubId })}
        />
        <Field label={text.name}>
          <Input
            value={name}
            maxLength={40}
            autoComplete="off"
            placeholder={text.fallbackName}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <ChoiceGroup
          compact
          label={text.rival}
          value={rival}
          onChange={setRival}
          options={RIVALS.map(([value, key]) => ({ value, title: text[key] }))}
        />
        {opening.failure ? (
          <p role="alert" className="text-sm text-danger">
            {text.createFailed}
          </p>
        ) : null}
        <Button type="submit" loading={opening.starting} className="justify-self-start">
          {text.create}
        </Button>
      </form>
    </SectionCard>
  );
}
