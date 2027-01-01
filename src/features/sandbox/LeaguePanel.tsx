import { useMemo, useState } from "react";

import { RangeField } from "@/components/game/RangeField";
import { SectionCard } from "@/components/game/screen-parts";
import { CLUBS, getLeague, LEAGUES } from "@/game/data/leagues";
import * as sandbox from "@/game/sandbox";
import { fillMessage } from "@/i18n/feature-messages";
import type { PanelProps } from "./panel";
import { ClubPick, WaitButton } from "./parts";

const named = (id: string) => CLUBS[id]?.name ?? id;

type Picked = { leagueId: string; clubId: string };

/** The first club of the league, or of the first league that has one to offer. */
function firstPick(clubIds: (id: string) => string[], leagueId: string): Picked {
  const league = [leagueId, ...LEAGUES.map(({ id }) => id)].find((id) => clubIds(id).length)!;
  return { leagueId: league, clubId: clubIds(league)[0]! };
}

export function LeaguePanel({ career, text, locked, change }: PanelProps) {
  // Thousands of clubs are asked for their league, so not at every move of the slider.
  const clubIds = useMemo(() => sandbox.clubsByPlace(career), [career]);
  const listed = useMemo(() => LEAGUES.filter(({ id }) => clubIds(id).length > 0), [clubIds]);
  const rivals = (id: string) => clubIds(id).filter((each) => each !== career.clubId);

  const [picked, setStrong] = useState<Picked>(() => firstPick(rivals, career.leagueId));
  // A swap may have taken the club out of the league it was chosen from.
  const strong = rivals(picked.leagueId).includes(picked.clubId)
    ? picked
    : firstPick(rivals, picked.leagueId);
  const original = CLUBS[strong.clubId]?.strength ?? 70;
  const kept = career.sandbox?.strength?.[strong.clubId] ?? original;
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? kept;

  const [from, setFirst] = useState<Picked>(() => firstPick(clubIds, career.leagueId));
  const first = clubIds(from.leagueId).includes(from.clubId)
    ? from
    : firstPick(clubIds, from.leagueId);
  // Only clubs that can take the place, asked one by one: a league may have both kinds.
  const open = useMemo(() => {
    const { country } = getLeague(first.leagueId);
    return new Map(
      LEAGUES.filter((league) => league.country === country).map((league) => [
        league.id,
        clubIds(league.id).filter(
          (club) => sandbox.swapRefusal(career, first.clubId, club) === null,
        ),
      ]),
    );
  }, [career, clubIds, first.leagueId, first.clubId]);
  const openIds = (id: string) => open.get(id) ?? [];
  const partners = LEAGUES.filter((league) => openIds(league.id).length > 0);
  const [chosen, setSecond] = useState<Picked>(first);
  const second = openIds(chosen.leagueId).includes(chosen.clubId)
    ? chosen
    : partners[0]
      ? firstPick(openIds, openIds(chosen.leagueId).length ? chosen.leagueId : partners[0].id)
      : null;
  const waiting = career.sandbox?.swaps ?? [];
  const taken =
    !!second && waiting.some((pair) => pair.includes(first.clubId) || pair.includes(second.clubId));

  return (
    <div className="file-stack">
      <SectionCard title={text.strengthTitle}>
        <div className="grid gap-4">
          <p className="file-note">{text.strengthHint}</p>
          <ClubPick
            leagues={listed}
            {...strong}
            clubIds={rivals}
            text={text}
            onChange={(leagueId, clubId) => {
              setStrong({ leagueId, clubId });
              setDraft(null);
            }}
          />
          <RangeField
            label={text.strength}
            value={shown}
            text={String(shown)}
            min={sandbox.STRENGTH.min}
            max={sandbox.STRENGTH.max}
            onChange={setDraft}
          />
          <div className="flex flex-wrap gap-2">
            <WaitButton
              variant="outline"
              locked={locked}
              onClick={() => {
                if (change(sandbox.setClubStrength(career, strong.clubId, shown))) setDraft(null);
              }}
            >
              {text.apply}
            </WaitButton>
            {kept !== original ? (
              <WaitButton
                variant="ghost"
                locked={locked}
                onClick={() => {
                  if (change(sandbox.setClubStrength(career, strong.clubId, null))) setDraft(null);
                }}
              >
                {text.original}
              </WaitButton>
            ) : null}
          </div>
        </div>
      </SectionCard>
      <SectionCard title={text.swapTitle}>
        <div className="grid gap-4">
          <p className="file-note">
            {sandbox.isSeasonFresh(career) ? text.swapNow : text.swapLater} {text.swapHint}
          </p>
          <ClubPick
            label={text.first}
            leagues={listed}
            {...first}
            clubIds={clubIds}
            text={text}
            onChange={(leagueId, clubId) => setFirst({ leagueId, clubId })}
          />
          {second ? (
            <>
              <ClubPick
                label={text.second}
                leagues={partners}
                {...second}
                clubIds={openIds}
                text={text}
                onChange={(leagueId, clubId) => setSecond({ leagueId, clubId })}
              />
              {taken ? <p className="file-note">{text.swapTaken}</p> : null}
              <WaitButton
                variant="outline"
                className="justify-self-start"
                locked={locked || taken}
                onClick={() => {
                  if (!change(sandbox.swapClubs(career, first.clubId, second.clubId))) return;
                  // The clubs may be in the other league now: start from its first ones.
                  if (sandbox.isSeasonFresh(career)) {
                    setFirst({ leagueId: first.leagueId, clubId: second.clubId });
                    setSecond({ leagueId: second.leagueId, clubId: first.clubId });
                  }
                }}
              >
                {text.swap}
              </WaitButton>
            </>
          ) : (
            <p className="file-note">{text.swapNone}</p>
          )}
          {waiting.length ? (
            <>
              <h3>{text.waiting}</h3>
              <ul className="file-rows">
                {waiting.map(([a, b]) => {
                  const pair = fillMessage(text.pair, { a: named(a), b: named(b) });
                  return (
                    <li key={a + b}>
                      <span className="min-w-0 flex-1">{pair}</span>
                      <WaitButton
                        variant="ghost"
                        locked={locked}
                        aria-label={`${text.undo}: ${pair}`}
                        onClick={() => change(sandbox.cancelSwap(career, a, b))}
                      >
                        {text.undo}
                      </WaitButton>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
}
