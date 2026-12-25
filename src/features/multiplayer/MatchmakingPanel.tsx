import { useCallback, useEffect, useRef, useState } from "react";

import { SectionCard } from "@/components/game/screen-parts";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { multiplayerMatchmakingMessages } from "@/i18n/multiplayer-matchmaking-messages";
import { useT } from "@/i18n/provider";
import type { MatchmakingQueueStatus } from "@/lib/matchmaking.functions";

interface Props {
  clubId: string;
  online: boolean;
  onMatched: (roomId: string) => Promise<boolean>;
}

/** UI only: the authenticated server owns the queue, opponent and MMR. */
export function MatchmakingPanel({ clubId, online, onMatched }: Props) {
  const { t, lang } = useT();
  const copy = multiplayerMatchmakingMessages(lang);
  const [status, setStatus] = useState<MatchmakingQueueStatus | null>(null);
  const [mode, setMode] = useState<"casual" | "ranked">("casual");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const lastOpenedRoom = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    if (!online) return;
    try {
      const { getMatchmakingQueueStatus } = await import("@/lib/matchmaking.functions");
      const state = await getMatchmakingQueueStatus({ data: {} });
      setStatus(state);
      setError(state.status === "unavailable");
    } catch {
      setError(true);
      setStatus({ status: "unavailable" });
    }
  }, [online]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const isSearching = status?.status === "waiting" || status?.status === "reserved";
  useEffect(() => {
    if (!isSearching || !online) return;
    const timer = window.setInterval(() => void refresh(), 4000);
    return () => window.clearInterval(timer);
  }, [isSearching, online, refresh]);

  useEffect(() => {
    if (status?.status !== "matched" || !online) return;
    const roomId = status.roomId;
    if (lastOpenedRoom.current === roomId) return;
    lastOpenedRoom.current = roomId;
    void onMatched(roomId).then(
      (opened) => {
        if (!opened && lastOpenedRoom.current === roomId) {
          lastOpenedRoom.current = null;
          setError(true);
        }
      },
      () => {
        lastOpenedRoom.current = null;
        setError(true);
      },
    );
  }, [online, onMatched, status]);

  async function join() {
    if (!online || busy || isSearching) return;
    setBusy(true);
    setError(false);
    try {
      const { joinMatchmakingQueue } = await import("@/lib/matchmaking.functions");
      const result = await joinMatchmakingQueue({ data: { clubId, mode } });
      if (!result.ok) setError(true);
      else await refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    if (!online || busy || status?.status !== "waiting") return;
    setBusy(true);
    setError(false);
    try {
      const { leaveMatchmakingQueue } = await import("@/lib/matchmaking.functions");
      const result = await leaveMatchmakingQueue({ data: {} });
      if (!result.ok) setError(true);
      else await refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  // Fail closed. The flag must be enabled by an authenticated server and a
  // supported matchmaking region must be configured before any queue UI shows.
  if (status === null || status.status === "disabled") return null;

  const unavailable = status.status === "unavailable";
  const progress =
    status.status === "waiting"
      ? copy.waiting
      : status.status === "reserved"
        ? copy.reserved
        : status.status === "matched"
          ? copy.matched
          : "";

  return (
    <SectionCard title={copy.title}>
      <p className="text-sm text-muted-foreground">{copy.description}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
        <fieldset disabled={busy || isSearching} className="flex gap-6">
          <legend className="sr-only">{copy.mode}</legend>
          {(["casual", "ranked"] as const).map((option) => (
            <label key={option} className="flex min-h-11 cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="matchmaking-mode"
                value={option}
                checked={mode === option}
                onChange={() => setMode(option)}
                className="size-4 accent-primary"
              />
              {copy[option]}
            </label>
          ))}
        </fieldset>
        {status.status === "waiting" ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => void leave()}
            disabled={!online}
            loading={busy}
          >
            {copy.cancel}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={() => void join()}
            disabled={!online || isSearching || status.status !== "not_joined"}
            loading={busy}
          >
            {copy.join}
          </Button>
        )}
      </div>
      <p
        role="status"
        aria-live="polite"
        className="mt-3 text-sm text-muted-foreground empty:hidden"
      >
        {progress}
      </p>
      {unavailable || error ? (
        <Alert variant={unavailable ? "warning" : "destructive"} className="mt-3 items-center">
          <AlertContent>{unavailable ? copy.unavailable : copy.error}</AlertContent>
          {unavailable ? (
            <Button type="button" variant="outline" lang={lang} onClick={() => void refresh()}>
              {t("common.retry")}
            </Button>
          ) : null}
        </Alert>
      ) : null}
    </SectionCard>
  );
}
