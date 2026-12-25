import type { ReactNode } from "react";

import { Crest } from "@/components/game/Crest";
import { useResultWords } from "@/components/game/result-words";
import { CLUBS } from "@/game/data/leagues";
import "@/components/game/competition-interface.css";

/** Two clubs and their score. Names wrap instead of being cut on a phone. */
export function FixtureRow({
  home,
  away,
  score,
  mine,
  children,
}: {
  home: string;
  away: string;
  /** Nothing until the match is played. */
  score: string | null;
  mine: boolean;
  children?: ReactNode;
}) {
  const words = useResultWords();
  const side = (id: string) => {
    const club = CLUBS[id];
    return (
      <span className="fixture-side">
        {club ? <Crest club={club} size={24} detail="simple" /> : null}
        <span>{club?.name ?? "—"}</span>
      </span>
    );
  };
  return (
    <li className="fixture" data-mine={mine || undefined}>
      {side(home)}
      <strong>
        {score ?? (
          <>
            <span aria-hidden="true">×</span>
            <span className="sr-only">{words.versus}</span>
          </>
        )}
      </strong>
      {side(away)}
      {children}
    </li>
  );
}
