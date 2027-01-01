import { useMemo, useState } from "react";

import { AskFirst } from "@/components/game/AskFirst";
import { RangeField } from "@/components/game/RangeField";
import { SectionCard } from "@/components/game/screen-parts";
import { buildReadySquad } from "@/game/career-squad";
import { getLeague, LEAGUES } from "@/game/data/leagues";
import { effectivePlayer } from "@/game/player-development";
import { leagueClubIds } from "@/game/league-clubs";
import * as sandbox from "@/game/sandbox";
import type { Player } from "@/game/types";
import { fillMessage } from "@/i18n/feature-messages";
import { positionCodes } from "@/i18n/position-codes";
import { useT } from "@/i18n/provider";
import type { PanelProps } from "./panel";
import { ClubPick, WaitButton } from "./parts";

const ORDER = { GK: 0, DF: 1, MF: 2, FW: 3 } as const;
const FIELDS = [
  ["ovr", 20, 99],
  ["potential", 20, 99],
  ["age", 15, 45],
  ["morale", 0, 100],
  ["condition", 0, 100],
  ["injuryWeeks", 0, 52],
] as const;

function PlayerForm({
  player,
  text,
  locked,
  onSave,
}: Pick<PanelProps, "text" | "locked"> & {
  player: Player;
  onSave: (edit: sandbox.PlayerEdit) => void;
}) {
  const [draft, setDraft] = useState<sandbox.PlayerEdit>({});
  return (
    <div className="grid basis-full gap-4 pb-4">
      <div className="creation-pair">
        {FIELDS.map(([key, min, max]) => {
          const typed = draft[key] ?? player[key] ?? min;
          // Nobody is better than his own potential. The weeks leave fractions behind.
          const value = Math.round(
            key === "potential" ? Math.max(typed, draft.ovr ?? player.ovr) : typed,
          );
          return (
            <RangeField
              key={key}
              label={text[key]}
              value={value}
              text={String(value)}
              min={min}
              max={max}
              onChange={(next) => setDraft((old) => ({ ...old, [key]: next }))}
            />
          );
        })}
      </div>
      <WaitButton className="justify-self-start" locked={locked} onClick={() => onSave(draft)}>
        {text.savePlayer}
      </WaitButton>
    </div>
  );
}

export function SquadPanel({ career, text, locked, change }: PanelProps) {
  const codes = positionCodes(useT().lang);
  const [open, setOpen] = useState<string | null>(null);
  const [pick, setPick] = useState(() => ({
    leagueId: career.leagueId,
    clubId: leagueClubIds(career).find((id) => id !== career.clubId) ?? "",
  }));
  const squad = Object.values(career.players)
    .filter((player) => player.clubId === career.clubId)
    .map((player) => effectivePlayer(player, career))
    .sort((a, b) => ORDER[a.pos] - ORDER[b.pos] || b.ovr - a.ovr);
  const others = useMemo(
    () => (pick.clubId ? buildReadySquad(pick.clubId).sort((a, b) => b.ovr - a.ovr) : []),
    [pick.clubId],
  );
  const full = squad.length >= sandbox.SQUAD.max;
  const about = (player: Player) =>
    fillMessage(text.player, {
      pos: codes[player.pos],
      age: player.age,
      ovr: Math.round(player.ovr),
    });

  return (
    <div className="file-stack">
      <SectionCard title={fillMessage(text.squadTitle, { n: squad.length })}>
        <p className="file-note">{text.minSquad}</p>
        <ul className="file-rows">
          {squad.map((player) => (
            <li key={player.id} className="flex-wrap">
              <span className="min-w-0 flex-1">
                {player.name}
                <small>{about(player)}</small>
              </span>
              <WaitButton
                variant="ghost"
                locked={false}
                aria-expanded={open === player.id}
                aria-label={`${open === player.id ? text.close : text.edit}: ${player.name}`}
                onClick={() => setOpen(open === player.id ? null : player.id)}
              >
                {open === player.id ? text.close : text.edit}
              </WaitButton>
              {sandbox.canDrop(career, player.id) ? (
                <AskFirst
                  label={text.drop}
                  subject={player.name}
                  question={fillMessage(text.dropAsk, { name: player.name })}
                  yes={text.drop}
                  no={text.no}
                  disabled={locked}
                  onYes={() => change(sandbox.dropPlayer(career, player.id))}
                />
              ) : null}
              {open === player.id ? (
                <PlayerForm
                  player={player}
                  text={text}
                  locked={locked}
                  onSave={(edit) => {
                    if (change(sandbox.editPlayer(career, player.id, edit))) setOpen(null);
                  }}
                />
              ) : null}
            </li>
          ))}
        </ul>
      </SectionCard>
      <SectionCard title={text.bringTitle}>
        <div className="grid gap-4">
          <p className="file-note">
            {full ? fillMessage(text.fullSquad, { n: sandbox.SQUAD.max }) : text.bringHint}
          </p>
          <ClubPick
            leagues={LEAGUES}
            {...pick}
            clubIds={(id) => leagueClubIds(career, id).filter((each) => each !== career.clubId)}
            text={text}
            onChange={(leagueId, clubId) => setPick({ leagueId, clubId })}
          />
          <ul className="file-rows">
            {others.map((player) => (
              <li key={player.id}>
                <span className="min-w-0 flex-1">
                  {player.name}
                  <small>{about(player)}</small>
                </span>
                {career.players[sandbox.broughtId(player.id)] ? (
                  <small>{text.here}</small>
                ) : full ? null : (
                  <WaitButton
                    variant="outline"
                    locked={locked}
                    aria-label={`${text.bring}: ${player.name}`}
                    onClick={() =>
                      change(sandbox.bringPlayer(career, player, getLeague(pick.leagueId).name))
                    }
                  >
                    {text.bring}
                  </WaitButton>
                )}
              </li>
            ))}
          </ul>
        </div>
      </SectionCard>
    </div>
  );
}
