import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { AskFirst } from "@/components/game/AskFirst";
import { SectionCard } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { fillMessage } from "@/i18n/feature-messages";
import { isBefore, type Moment } from "./fast-forward";
import type { PanelProps } from "./panel";
import { WaitButton } from "./parts";

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, at) => from + at);

export function TimePanel({
  career,
  text,
  locked,
  running,
  stopping,
  onGo,
  onStop,
  onRemove,
}: Omit<PanelProps, "change"> & {
  /** The season under simulation. */
  running: number | null;
  stopping: boolean;
  onGo: (target: Moment) => void;
  onStop: () => void;
  onRemove: () => void;
}) {
  const [target, setTarget] = useState<Moment>({ season: career.season + 1, round: 1 });
  const rounds = Math.max(1, ...career.fixtures.map((match) => match.round));
  const ahead = isBefore(career, target);
  return (
    <div className="file-stack">
      <SectionCard title={text.timeTitle}>
        <div className="grid gap-4">
          <p className="file-note">
            {career.sacked
              ? text.sacked
              : `${fillMessage(text.timeNow, { season: career.season, round: career.round })} ${text.goHint}`}
          </p>
          <div className="creation-pair">
            <Field label={text.startSeason}>
              <NativeSelect
                value={target.season}
                onChange={(event) => setTarget({ ...target, season: Number(event.target.value) })}
              >
                {range(career.season, career.season + 5).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={text.startAt} {...(ahead ? {} : { hint: text.past })}>
              <NativeSelect
                value={target.round}
                onChange={(event) => setTarget({ ...target, round: Number(event.target.value) })}
              >
                {range(1, rounds).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <p role="status" className="text-sm empty:hidden">
            {running === null
              ? null
              : stopping
                ? text.stopping
                : fillMessage(text.simulating, { n: running })}
          </p>
          <div className="flex flex-wrap gap-2">
            {running === null ? (
              <WaitButton
                locked={locked || !ahead || career.sacked === true}
                onClick={() => onGo(target)}
              >
                {text.go}
              </WaitButton>
            ) : (
              <Button type="button" variant="outline" loading={stopping} onClick={onStop}>
                {text.stop}
              </Button>
            )}
            {running === null && !career.sacked ? (
              <Link to="/dashboard" className={buttonVariants({ variant: "outline" })}>
                {text.play}
              </Link>
            ) : null}
          </div>
        </div>
      </SectionCard>
      <SectionCard title={text.removeTitle}>
        <div className="flex flex-wrap items-center gap-4">
          <p className="file-note basis-full">{text.deviceOnly}</p>
          <AskFirst
            variant="outline"
            label={text.remove}
            question={text.removeAsk}
            yes={text.remove}
            no={text.no}
            disabled={locked}
            onYes={onRemove}
          />
        </div>
      </SectionCard>
    </div>
  );
}
