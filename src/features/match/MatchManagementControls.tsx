import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import type { Player } from "@/game/types";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import { useT } from "@/i18n/context";
import { deskMessages } from "@/i18n/desk-messages";
import { matchPanelMessages } from "@/i18n/match-panel-messages";

const MAX_SUBS = 5;

export type OnPitchPlayer = { pid: string; number: number; name: string };

/** Mentality, pressing and live substitutions for the manager's side. */
export function MatchManagementControls({
  myTactics,
  setMentality,
  setPressing,
  subsUsed,
  onPitch,
  benchAvailable,
  onSubstitute,
}: {
  myTactics: { mentality: number; pressing: number };
  setMentality: (value: number) => void;
  setPressing: (value: number) => void;
  subsUsed: number;
  onPitch: OnPitchPlayer[];
  benchAvailable: Player[];
  /** Resolves true once the match accepted the change. */
  onSubstitute: (outPid: string, incoming: Player) => Promise<boolean>;
}) {
  const { lang } = useT();
  const codes = usePositionCodes();
  const words = matchPanelMessages(lang);
  const { mentalities, pressings } = deskMessages(lang);
  const [outPid, setOutPid] = useState("");
  const [inId, setInId] = useState("");
  const [sending, setSending] = useState(false);
  const [refused, setRefused] = useState(false);
  const closed = subsUsed >= MAX_SUBS ? words.noSubs : benchAvailable.length ? null : words.noBench;

  async function confirmSub() {
    const incoming = benchAvailable.find((p) => p.id === inId);
    if (!outPid || !incoming || closed || sending) return;
    setSending(true);
    const accepted = await onSubstitute(outPid, incoming).catch(() => false);
    setSending(false);
    setRefused(!accepted);
    if (accepted) {
      setOutPid("");
      setInId("");
    }
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Field label={words.mentality}>
          <NativeSelect
            value={myTactics.mentality}
            onChange={(e) => setMentality(Number(e.target.value))}
          >
            {mentalities.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={words.pressing}>
          <NativeSelect
            value={myTactics.pressing}
            onChange={(e) => setPressing(Number(e.target.value))}
          >
            {pressings.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <section aria-label={words.subs}>
        <h3 className="flex items-center justify-between text-sm font-semibold">
          {words.subs}
          <span className="tabular-nums text-muted-foreground">
            {subsUsed}/{MAX_SUBS}
          </span>
        </h3>
        {closed ? (
          <p className="mt-2 text-sm text-muted-foreground">{closed}</p>
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-3">
            <Field label={words.out}>
              <NativeSelect value={outPid} onChange={(e) => setOutPid(e.target.value)}>
                <option value="">{words.pick}</option>
                {onPitch.map((p) => (
                  <option key={p.pid} value={p.pid}>
                    {p.number} {p.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label={words.in}>
              <NativeSelect value={inId} onChange={(e) => setInId(e.target.value)}>
                <option value="">{words.pick}</option>
                {benchAvailable.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.number} {p.name} ({codes[p.pos]})
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Button
              type="button"
              variant="secondary"
              className="col-span-2"
              disabled={!outPid || !inId}
              aria-busy={sending || undefined}
              onClick={() => void confirmSub()}
            >
              {words.confirmSub}
            </Button>
            {refused ? (
              <p role="alert" className="col-span-2 text-sm text-danger">
                {words.subRefused}
              </p>
            ) : null}
          </div>
        )}
      </section>
    </>
  );
}
