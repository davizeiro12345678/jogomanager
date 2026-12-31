import { Button } from "@/components/ui/button";
import { toneClass } from "@/components/ui/hud-tone";
import { matchReadiness } from "@/game/career-desk";
import type { CareerState } from "@/game/types";
import type { Grievance } from "@/game/unhappy";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import type { SquadFirstMessages } from "@/i18n/squad-first-messages";
import { complaint, talkMessages } from "@/i18n/talk-messages";
import { talkedThisRound } from "./room-talk";

/**
 * The most urgent case of the squad and the way to it. A starter who cannot
 * play comes before a complaint; a player already heard this round has nothing
 * left to answer. With no case the page starts at the line-up.
 */
export function SquadFirst({
  career,
  grievances,
  words,
  onReplace,
  onTalk,
}: {
  career: CareerState;
  /** The most serious one first, as `detectUnhappy` gives them. */
  grievances: readonly Grievance[];
  words: SquadFirstMessages;
  /** Leads to who can come in for the starter with this id. */
  onReplace: (pid: string) => void;
  /** Leads to the talk with the player with this id. */
  onTalk: (pid: string) => void;
}) {
  const { lang } = useT();
  const { out } = matchReadiness(career);
  const waiting = grievances.filter((g) => !talkedThisRound(career, g.pid));
  const [first] = waiting;
  const unhappy = first && career.players[first.pid];

  let title: string, hint: string, action: string, go: () => void;
  let tone: "bad" | "warn" = "bad";
  if (out[0]) {
    const [starter] = out;
    const one = out.length === 1;
    title = fillMessage(one ? words.outOne : words.outMany, { name: starter.name, n: out.length });
    hint = one
      ? words.outOneHint
      : fillMessage(words.outManyHint, { names: out.map((p) => p.name).join(", ") });
    action = words.choose;
    go = () => onReplace(starter.id);
  } else if (first && unhappy) {
    const others = waiting.length - 1;
    title = fillMessage(words.unhappy, { name: unhappy.name });
    hint = complaint(first.reason, talkMessages(lang))[1];
    if (others)
      hint += ` ${others === 1 ? words.othersOne : fillMessage(words.othersMany, { n: others })}`;
    action = words.talk;
    go = () => onTalk(first.pid);
    if (first.level < 3) tone = "warn";
  } else return null;

  return (
    <section className={`file-decision ${toneClass[tone]}`} aria-labelledby="squad-first">
      <div>
        <h2 id="squad-first">{title}</h2>
        <p>{hint}</p>
      </div>
      <div className="file-decision-actions">
        <Button type="button" onClick={go}>
          {action}
        </Button>
      </div>
    </section>
  );
}
