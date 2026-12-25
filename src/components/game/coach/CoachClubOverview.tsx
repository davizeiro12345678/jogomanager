import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { HudBar } from "@/components/ui/hud";
import { toneFor } from "@/components/ui/hud-tone";
import type { summarizeCoachSquad } from "@/game/coach-office";
import { formatMoney } from "@/game/economy";
import type { CareerState } from "@/game/types";
import { coachMessages } from "@/i18n/coach-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";

export function CoachClubOverview({
  career,
  squad,
}: {
  career: CareerState;
  squad: ReturnType<typeof summarizeCoachSquad>;
}) {
  const { lang } = useT();
  const words = coachMessages(lang);
  const bars = [
    [words.morale, squad.morale],
    [words.condition, squad.condition],
    [words.form, squad.form],
    [words.trust, career.approval],
    [words.fans, career.fanApproval],
  ] as const;
  return (
    <section id="coach-club" className="coach-office-band" aria-labelledby="coach-club-title">
      <div className="coach-section-heading">
        <h2 id="coach-club-title">{words.club}</h2>
        <Link to="/board" className="file-card-link">
          {words.board} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <div className="coach-meters">
        {bars.map(([label, value]) => (
          <HudBar key={label} label={label} value={value} tone={toneFor(value)} />
        ))}
        <HudBar
          label={words.pressure}
          value={career.pressure}
          tone={toneFor(100 - career.pressure)}
        />
      </div>
      <dl className="file-facts">
        <div>
          <dt>{words.cash}</dt>
          <dd>{formatMoney(career.finances.budget, 1, featureMessageLanguage(lang))}</dd>
        </div>
        <div>
          <dt>{words.goal}</dt>
          <dd>{fillMessage(words.goalText, { n: career.objective })}</dd>
        </div>
        <div>
          <dt>{words.offers}</dt>
          <dd>{career.jobOffers.length}</dd>
        </div>
      </dl>
    </section>
  );
}
