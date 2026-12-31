import { useCallback, useEffect, useRef, useState } from "react";

import { Crest } from "@/components/game/Crest";
import { SectionCard } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import { StatePanel, type ContentState } from "@/components/ui/content-state";
import { CLUBS } from "@/game/data/leagues";
import type { CareerState } from "@/game/types";
import { activityMessages } from "@/i18n/activity-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { getConfiguredSupabaseClient } from "@/integrations/supabase/client";
import "@/components/game/career-file.css";

type PublicRankingRow = {
  rank: number;
  public_name: string;
  club_id: string | null;
  weekly_active_seconds: number;
  active_streak: number;
  matches_completed: number;
  wins: number;
};

type OwnRankingRow = {
  public_name: string;
  club_id: string;
  active_seconds: number;
  weekly_active_seconds: number;
  active_streak: number;
  opted_in: boolean;
  matches_completed: number;
  wins: number;
};

/** How long the page was in use, in hours and minutes. */
function duration(seconds: number, words: ReturnType<typeof activityMessages>) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return fillMessage(h > 0 ? words.hours : words.minutes, { h, m });
}

export function ActivityRanking({
  career,
  signedIn,
}: {
  career: CareerState;
  signedIn: boolean | null;
}) {
  const words = activityMessages(useT().lang);
  const [rows, setRows] = useState<PublicRankingRow[]>([]);
  const [mine, setMine] = useState<OwnRankingRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<"load" | "save" | null>(null);

  const request = useRef(0);
  const load = useCallback(async () => {
    const generation = ++request.current;
    setLoading(true);
    setFailed(null);
    setMine(null);
    try {
      const supabase = getConfiguredSupabaseClient();
      if (!supabase) throw new Error();
      const [ranking, own] = await Promise.all([
        supabase.rpc("get_public_activity_rankings", { p_limit: 20 }),
        signedIn ? supabase.rpc("get_own_activity_ranking") : null,
      ]);
      if (request.current !== generation) return;
      if (ranking.error || own?.error) throw new Error();
      setRows(ranking.data ?? []);
      setMine(own?.data?.[0] ?? null);
    } catch {
      if (request.current === generation) {
        setRows([]);
        setFailed("load");
      }
    } finally {
      if (request.current === generation) setLoading(false);
    }
  }, [signedIn]);

  useEffect(() => {
    void load();
    return () => {
      request.current += 1;
    };
  }, [load]);

  const setParticipation = async (optedIn: boolean) => {
    const generation = request.current;
    setSaving(true);
    setFailed(null);
    try {
      const supabase = getConfiguredSupabaseClient();
      // Free play never puts its club or coach in the ranking.
      if (!signedIn || !supabase || career.sandbox) throw new Error();
      const { error } = await supabase.rpc("set_activity_ranking_preferences", {
        p_opted_in: optedIn,
        p_public_name: career.managerName || words.coach,
        p_club_id: career.clubId,
      });
      if (error) throw error;
      if (request.current === generation) await load();
    } catch {
      if (request.current === generation) setFailed("save");
    } finally {
      setSaving(false);
    }
  };

  const list: ContentState | null = loading
    ? { kind: "loading", label: words.loading }
    : failed === "load"
      ? {
          kind: "error",
          title: words.failed,
          onRetry: () => void load(),
          retryLabel: words.retry,
        }
      : rows.length
        ? null
        : { kind: "empty", title: words.empty };

  return (
    <SectionCard title={words.title} className="md:col-span-2">
      <p className="text-sm text-muted-foreground">{words.hint}</p>
      {signedIn === false ? (
        <p className="mt-1 text-sm text-muted-foreground">{words.signIn}</p>
      ) : null}
      {signedIn ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border p-4">
          <div className="min-w-0 flex-1 basis-64">
            <p className="font-semibold">{words.choice}</p>
            <p className="mt-1 max-w-prose text-sm text-muted-foreground">{words.choiceText}</p>
          </div>
          <Button
            type="button"
            variant={mine?.opted_in ? "outline" : "default"}
            loading={saving}
            onClick={() => void setParticipation(!mine?.opted_in)}
          >
            {mine?.opted_in ? words.leave : words.join}
          </Button>
        </div>
      ) : null}
      {failed === "save" ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {words.notSaved}
        </p>
      ) : null}
      {mine ? (
        <dl className="file-facts mt-4 sm:grid-cols-3">
          {[
            [words.total, duration(mine.active_seconds, words)],
            [words.week, duration(mine.weekly_active_seconds, words)],
            [words.streak, mine.active_streak],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div className="mt-4">
        {list ? (
          <StatePanel state={list} />
        ) : (
          <ol className="file-rows">
            {rows.map((row, index) => {
              const club = row.club_id ? CLUBS[row.club_id] : undefined;
              return (
                <li key={`${row.rank}-${row.public_name}-${row.club_id}`}>
                  <span className="w-6 text-end font-mono tabular-nums text-muted-foreground">
                    {row.rank ?? index + 1}
                  </span>
                  {club ? <Crest club={club} size={32} detail="simple" /> : null}
                  <span className="min-w-0 flex-1 break-words">
                    <strong>{row.public_name}</strong>
                    <small>{club?.name ?? words.noClub}</small>
                  </span>
                  <span className="whitespace-nowrap font-mono tabular-nums">
                    {duration(row.weekly_active_seconds, words)}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </SectionCard>
  );
}
