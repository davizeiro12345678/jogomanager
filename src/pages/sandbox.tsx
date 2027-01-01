import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { GameShell } from "@/components/game/GameShell";
import { NoCareer } from "@/components/game/screen-kit";
import { ScreenTabs, SectionCard } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import { ErrorPanel } from "@/components/ui/content-state";
import { ClubPanel } from "@/features/sandbox/ClubPanel";
import { CreateSandbox } from "@/features/sandbox/CreateSandbox";
import { eraseSandboxLeftovers } from "@/features/sandbox/erase";
import { fastForward, type Moment } from "@/features/sandbox/fast-forward";
import { LeaguePanel } from "@/features/sandbox/LeaguePanel";
import { SquadPanel } from "@/features/sandbox/SquadPanel";
import { TimePanel } from "@/features/sandbox/TimePanel";
import { autoSeasonAsync } from "@/game/simWorkerClient";
import type { CareerState } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { usePageMessages } from "@/i18n/page-messages";
import sandboxMessages from "@/i18n/pages/sandbox";
import { useT } from "@/i18n/provider";
import { isSandboxSlot, openSlot } from "@/lib/career-slot";
import "@/components/game/career-file.css";

/** One notice in place of the last: changes are made one after the other here. */
const NOTICE = { id: "free-play" };
type Tab = "club" | "squad" | "leagues" | "time";

export function SandboxPage() {
  const text = usePageMessages(sandboxMessages);
  const { lang } = useT();
  const opened = useCareer();
  const { career: ready, settling, status, saving, isLoading, sync, update, reset, retry } = opened;
  // Seasons take a while, and the career may be read again meanwhile: what is kept at the end
  // goes to the career of that moment.
  const latest = useRef(opened);
  useEffect(() => {
    latest.current = opened;
  });
  // The device refused the change and the career went back to what it was.
  const refused = status === "error" && !saving;
  useEffect(() => {
    if (refused) toast.dismiss(NOTICE.id);
  }, [refused]);
  const free = isSandboxSlot();
  const [tab, setTab] = useState<Tab>("club");
  const [running, setRunning] = useState<number | null>(null);
  const [stopping, setStopping] = useState(false);
  const stop = useRef(false);
  const [removing, setRemoving] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const career = ready ?? settling;

  if (free && !career && (isLoading || status === "error" || status === "offline"))
    return <NoCareer loading={isLoading} title={text.title} />;

  // The other career opens only after everything of this one is on the device.
  const writing = saving || (free ? !!career && !ready : sync === "pending");
  const locked = !ready || saving || running !== null || removing;
  const go = (next: "normal" | "sandbox", to: string) => {
    try {
      openSlot(next, to);
    } catch {
      setBlocked(true);
    }
  };

  const change = (next: CareerState) => {
    if (next === ready) return true;
    if (locked || !update(next)) {
      toast.error(text.busy, NOTICE);
      return false;
    }
    toast.success(text.saved, NOTICE);
    return true;
  };

  const play = async (target: Moment) => {
    if (locked || !ready) return;
    stop.current = false;
    setStopping(false);
    setRunning(ready.season);
    try {
      const next = await fastForward(ready, target, autoSeasonAsync, {
        onSeason: setRunning,
        stopped: () => stop.current,
      });
      const now = latest.current;
      const same =
        now.career?.clubId === ready.clubId &&
        now.career.season === ready.season &&
        now.career.round === ready.round;
      if (next !== ready && !(same && now.update(next))) toast.error(text.busy, NOTICE);
    } catch {
      toast.error(text.simFailed, NOTICE);
    } finally {
      setRunning(null);
      setStopping(false);
    }
  };

  const remove = async () => {
    setRemoving(true);
    const outcome = await reset().catch(() => ({ ok: false }));
    if (outcome.ok) {
      await eraseSandboxLeftovers();
      return go("normal", "/carreiras");
    }
    setRemoving(false);
    toast.error(text.removeFailed, NOTICE);
  };

  const panel = { career: career!, text, locked, change };
  return (
    <GameShell career={career}>
      <div className="file-page" lang={featureMessageLanguage(lang)} dir="ltr">
        <header className="file-head">
          <h1>{text.title}</h1>
          <p>{text.intro}</p>
        </header>
        {blocked ? (
          <p role="alert" className="mb-4 text-sm text-danger">
            {text.blocked}
          </p>
        ) : null}
        {free && career && refused ? (
          <ErrorPanel
            title={text.notStored}
            hint={text.notStoredHint}
            retryLabel={text.retry}
            onRetry={() => void retry()}
          />
        ) : null}
        {!free ? (
          <SectionCard>
            <div className="grid justify-items-start gap-3">
              <p>{text.safeNote}</p>
              <p>{text.noAwards}</p>
              <p>{text.deviceOnly}</p>
              <Button type="button" loading={writing} onClick={() => go("sandbox", "/sandbox")}>
                {text.enter}
              </Button>
            </div>
          </SectionCard>
        ) : (
          <>
            {career ? (
              <ScreenTabs
                label={text.tabs}
                value={tab}
                onValueChange={(next) => setTab(next as Tab)}
                tabs={[
                  { value: "club", label: text.tabClub },
                  { value: "squad", label: text.tabSquad },
                  { value: "leagues", label: text.tabLeagues },
                  { value: "time", label: text.tabTime },
                ]}
              >
                {tab === "club" ? (
                  <ClubPanel key={career.clubId} {...panel} />
                ) : tab === "squad" ? (
                  <SquadPanel key={career.clubId} {...panel} />
                ) : tab === "leagues" ? (
                  <LeaguePanel key={career.clubId} {...panel} />
                ) : (
                  <TimePanel
                    key={`${career.clubId}-${career.season}`}
                    {...panel}
                    running={running}
                    stopping={stopping}
                    onGo={(target) => void play(target)}
                    onStop={() => {
                      stop.current = true;
                      setStopping(true);
                    }}
                    onRemove={() => void remove()}
                  />
                )}
              </ScreenTabs>
            ) : (
              <CreateSandbox text={text} />
            )}
            <div className="mt-6 grid justify-items-start gap-2">
              <p className="file-note">
                {text.safeNote} {text.noAwards}
              </p>
              <Button
                type="button"
                variant="outline"
                loading={writing}
                aria-disabled={running !== null || undefined}
                onClick={() => {
                  if (running === null) go("normal", "/dashboard");
                }}
              >
                {text.leave}
              </Button>
            </div>
          </>
        )}
      </div>
    </GameShell>
  );
}
