import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useRef } from "react";

import type { TeamTalkKind } from "@/game/sim-contracts";
import { useT } from "@/i18n/context";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { matchPanelMessages } from "@/i18n/match-panel-messages";

import { TALK_EFFECTS } from "./talk-effects";

const KINDS = Object.keys(TALK_EFFECTS) as TeamTalkKind[];
const signed = (value: number) => (value > 0 ? `+${value}` : `−${Math.abs(value)}`);

/** Half time: the match waits here for the one thing the coach says to the team. */
export function HalfTimeTalk({
  club,
  home,
  away,
  onChoose,
}: {
  club: string;
  home: number;
  away: number;
  onChoose: (kind: TeamTalkKind) => void;
}) {
  const { lang } = useT();
  const words = matchPanelMessages(lang);
  const title = useRef<HTMLHeadingElement>(null);
  return (
    <DialogPrimitive.Root open>
      <DialogPrimitive.Content
        lang={featureMessageLanguage(lang)}
        dir="ltr"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          title.current?.focus({ preventScroll: true });
        }}
        // The second half only starts with a choice, so nothing else closes this.
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-background/85 p-4"
      >
        <div className="match-talk">
          <p className="text-sm text-warning">{words.halfTime}</p>
          <DialogPrimitive.Title ref={title} tabIndex={-1} className="mt-1 font-display text-xl">
            {fillMessage(words.halfTimeAsk, { club })}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-1 text-sm text-muted-foreground">
            {fillMessage(words.halfTimeScore, { home, away })}
          </DialogPrimitive.Description>
          <div className="mt-4 grid gap-2">
            {KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => onChoose(kind)}
                className="rounded-lg border border-input bg-card px-4 py-3 text-start hover:border-primary/45 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <strong className="text-base">{words[kind]}</strong>
                  <span className="text-sm text-muted-foreground">
                    {fillMessage(words.effect, {
                      morale: signed(TALK_EFFECTS[kind].morale),
                      stamina: signed(TALK_EFFECTS[kind].stamina),
                    })}
                  </span>
                </span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {words[`${kind}Say`]}
                </span>
              </button>
            ))}
          </div>
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Root>
  );
}
