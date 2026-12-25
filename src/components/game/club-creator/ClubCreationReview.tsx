import { Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getLeague } from "@/game/data/leagues";
import type { ClubCreationText } from "@/i18n/club-creation-messages";
import { clubStyleMessages } from "@/i18n/club-style-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { leagueLabel } from "@/lib/league-options";
import type { MyClub } from "@/lib/myClub";

/** Everything chosen, one row per step, each with the way back to it. */
export function ClubCreationReview({
  club,
  manager,
  text,
  onEdit,
}: {
  club: MyClub;
  /** Name, personality and reputation, already in the reader's language. */
  manager: string;
  text: ClubCreationText;
  onEdit: (step: number) => void;
}) {
  const { lang } = useT();
  const names = clubStyleMessages(lang);
  const rows = [
    [
      text.stepClub,
      club.name,
      club.short,
      club.city,
      club.founded,
      leagueLabel(getLeague(club.leagueId), lang),
    ],
    [
      text.stepCrest,
      names[`shape_${club.crest.shape}`],
      names[`crest_${club.crest.pattern}`],
      names[`emblem_${club.crest.emblem}`],
    ],
    [text.stepKit, names[`kit_${club.kit.pattern}`]],
    [
      text.stepHome,
      club.stadium.name,
      fillMessage(text.seats, {
        n: club.stadium.capacity.toLocaleString(featureMessageLanguage(lang)),
      }),
      text[`roof_${club.stadium.roof}`],
      text[`chant_${club.fans.chant}`],
    ],
    [text.stepManager, manager],
  ];
  return (
    <dl className="creation-review">
      {rows.map(([label, ...values], step) => (
        <div key={label}>
          <div>
            <dt>{label}</dt>
            <dd>{values.filter(Boolean).join(" · ")}</dd>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={fillMessage(text.edit, { part: String(label).toLocaleLowerCase(lang) })}
            onClick={() => onEdit(step)}
          >
            <Pencil aria-hidden="true" />
          </Button>
        </div>
      ))}
    </dl>
  );
}
