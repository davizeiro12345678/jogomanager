import { ClubHeritagePanel, ClubHonoursPanel } from "@/components/game/ClubHeritagePanel";
import { DatabaseClubInfo } from "@/components/game/DatabaseClubInfo";
import { RealClubInfo } from "@/components/game/RealClubInfo";
import { useClubDatabase, useRealClub } from "@/components/game/record/club-real-world";
import { StatePanel } from "@/components/ui/content-state";
import { useClubHeritage } from "@/hooks/useClubHeritage";
import { clubAttentionMessages } from "@/i18n/club-attention-messages";
import { clubMessages } from "@/i18n/club-messages";
import { useT } from "@/i18n/provider";

/**
 * What the real club has to say, each part as it arrives. The parts with
 * nothing stay out, so there is one notice at most: waiting, failed or empty.
 */
export default function ClubRealWorld({ clubId, name }: { clubId: string; name: string }) {
  const { lang } = useT();
  const words = clubMessages(lang);
  const own = clubAttentionMessages(lang);
  const heritage = useClubHeritage(clubId);
  const real = useRealClub(name);
  const database = useClubDatabase(clubId);

  const { data: story } = heritage;
  const identity = Boolean(story?.founded || story?.city || story?.stadium || story?.description);
  const honours = Boolean(story?.honours.length);
  const { data: today } = real;
  const moves = Boolean(today?.coach || today?.injuries.length || today?.transfers.length);
  const { data: squad } = database;
  const figures = Boolean(squad?.matches.length || squad?.players.length);

  const asked = [heritage, real, database];
  const waiting = asked.some((query) => query.isLoading);
  // Without a network a request waits in line: for the reader that is a failure.
  const failed = asked.filter((query) => query.isError || query.fetchStatus === "paused");
  const nothing = !(identity || honours || moves || figures);

  return (
    <div className="file-stack">
      {nothing ? null : (
        <div className="file-stack file-pair items-start">
          {identity ? <ClubHeritagePanel clubId={clubId} /> : null}
          {honours ? <ClubHonoursPanel clubId={clubId} /> : null}
          {moves ? <RealClubInfo name={name} /> : null}
          {figures ? <DatabaseClubInfo clubId={clubId} /> : null}
        </div>
      )}
      {waiting ? (
        <StatePanel state={{ kind: "loading", label: words.waiting, rows: nothing ? 3 : 1 }} />
      ) : failed.length ? (
        <StatePanel
          state={{
            kind: "error",
            title: own.failed,
            onRetry: () => failed.forEach((query) => void query.refetch()),
            retryLabel: words.retry,
          }}
        />
      ) : nothing ? (
        <StatePanel state={{ kind: "empty", title: own.nothing }} />
      ) : null}
    </div>
  );
}
