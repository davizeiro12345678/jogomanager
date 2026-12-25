import { BookOpen, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { playerGuideProgress } from "@/game/player-career/guide-progress";
import type { PlayerCareerState } from "@/game/player-career/types";
import type { AthletePanelText } from "@/i18n/athlete-panel-messages";
import { fillMessage } from "@/i18n/feature-messages";
import type { Tab } from "./player-tabs";

/** Contextual guidance stays outside the athlete render and simulation loops. */
export function PlayerCareerGuide({
  state,
  text,
  onOpenTab,
}: {
  state: PlayerCareerState;
  text: AthletePanelText;
  onOpenTab: (tab: Tab) => void;
}) {
  const progress = playerGuideProgress(state);
  const steps = [
    [text.guide1, text.guide1Text, progress.weekPlayed && text.done],
    [text.guide2, text.guide2Text, progress.appeared && text.guide2Done],
    [text.guide3, text.guide3Text, false],
    [text.guide4, text.guide4Text, false],
  ] as const;
  const tabs: Tab[] = state.retired ? ["saude", "historico"] : ["semana", "saude", "contrato"];
  return (
    <details className="athlete-guide">
      <summary>
        <BookOpen size={18} aria-hidden="true" />
        {text.guide}
      </summary>
      <p className="athlete-note">
        {fillMessage(text.guideDone, { done: progress.completed, total: progress.total })}
      </p>
      <ol>
        {steps.map(([title, detail, done]) => (
          <li key={title}>
            <h2>
              {title}
              {done ? (
                <small>
                  <Check size={16} aria-hidden="true" /> {done}
                </small>
              ) : null}
            </h2>
            <p className="athlete-note">{detail}</p>
          </li>
        ))}
      </ol>
      <div className="athlete-row">
        {tabs.map((tab) => (
          <Button key={tab} variant="outline" onClick={() => onOpenTab(tab)}>
            {fillMessage(text.openTab, { tab: text[`tab_${tab}`] })}
          </Button>
        ))}
      </div>
    </details>
  );
}
