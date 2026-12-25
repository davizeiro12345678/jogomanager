import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/context";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { matchPanelMessages } from "@/i18n/match-panel-messages";
import { StatRow } from "./MatchHud";
import { MatchMoment } from "./MatchMoment";
import type { Snap } from "./types";

const accuracy = (ok: number, all: number) => (all ? Math.round((ok / all) * 100) : 0);

/** Live match statistics: bottom drawer on phones, side panel on desktop. */
export function MatchStatsPanel({ snap, onClose }: { snap: Snap; onClose: () => void }) {
  const { lang } = useT();
  const words = matchPanelMessages(lang);
  return (
    <section
      aria-label={words.statistics}
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      className="match-stats-panel pointer-events-auto absolute inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 max-h-[55vh] space-y-3 overflow-y-auto p-4 md:inset-x-auto md:bottom-auto md:right-3 md:top-[6.75rem] md:max-h-[max(12rem,calc(100dvh-18.5rem))] md:w-64 md:p-3"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">{words.statistics}</h2>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label={words.closeStatistics}>
          <X aria-hidden="true" />
        </Button>
      </div>
      <StatRow label={words.possession} h={snap.poss[0]} a={snap.poss[1]} suffix="%" />
      <StatRow label={words.shots} h={snap.hShots} a={snap.aShots} />
      <StatRow label={words.onTarget} h={snap.hOn} a={snap.aOn} />
      <StatRow label={words.xg} h={snap.hXg} a={snap.aXg} digits={2} />
      <StatRow label={words.passes} h={snap.hPass} a={snap.aPass} />
      <StatRow label={words.passesOk} h={snap.hPassOk} a={snap.aPassOk} />
      <StatRow
        label={words.accuracy}
        h={accuracy(snap.hPassOk, snap.hPass)}
        a={accuracy(snap.aPassOk, snap.aPass)}
        suffix="%"
      />
      <StatRow label={words.corners} h={snap.hCorners} a={snap.aCorners} />
      <StatRow label={words.fouls} h={snap.hFouls} a={snap.aFouls} />
      <StatRow label={words.yellows} h={snap.hYellow} a={snap.aYellow} mark="bg-warning" />
      <StatRow label={words.reds} h={snap.hRed} a={snap.aRed} mark="bg-danger" />
      {/* On a phone the side feed is hidden, so the last moments are told here. */}
      <div className="md:hidden">
        <h3 className="mb-2 text-xs text-white/75">{words.moments}</h3>
        <div className="space-y-2 text-sm text-white/90">
          {[...snap.events]
            .reverse()
            .slice(0, 8)
            .map((event, i) => (
              <MatchMoment key={`${event.minute}-${i}`} event={event} className="flex gap-2" />
            ))}
        </div>
      </div>
    </section>
  );
}
