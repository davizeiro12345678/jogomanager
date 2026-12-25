import { Link } from "@tanstack/react-router";
import { MessageSquare, WifiOff } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { RoomChat } from "./RoomChat";
import { Crest } from "@/components/game/Crest";
import { Stadium3D, type CameraMode, type Quality } from "@/components/game/Stadium3D";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { CLUBS } from "@/game/data/leagues";
import { detectQuality } from "@/game/device";
import { WorkerMatchView } from "@/game/live-match";
import { buildTeamSetup } from "@/game/quickMatch";
import { createLiveMatchController, type LiveMatchController } from "@/game/simWorkerClient";
import { getLiveRoomConnectionState } from "@/game/multiplayer-connection";
import {
  AuthoritativeMatchSocketClient,
  type AuthorityConnectionStatus,
} from "@/game/online/authoritative-socket-client";
import { MATCH_SETTLEMENT_LEASE_MS } from "@/lib/multiplayer-settlement";
import type { MultiplayerRoomRecord as Room } from "@/lib/multiplayer.functions";
import { reportSilent } from "@/lib/silent-errors";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { multiplayerLiveMessages } from "@/i18n/multiplayer-live-messages";
import { multiplayerRoomMessages } from "@/i18n/multiplayer-room-messages";
import { useT } from "@/i18n/provider";

/**
 * Each browser renders a deterministic presentation seeded by the room ID.
 * The server keeps the outcome seed private and publishes the replayed score.
 */
export function LiveRoom({
  room,
  userId,
  isHost,
  online,
  leaving,
  leaveError,
  onExit,
}: {
  room: Room;
  userId: string;
  isHost: boolean;
  online: boolean;
  leaving: boolean;
  leaveError: "leaveSettling" | "leaveFailed" | null;
  onExit: () => void;
}) {
  const { lang } = useT();
  const copy = multiplayerLiveMessages(lang);
  const setups = useMemo(
    () => ({
      home: buildTeamSetup(room.host_club),
      away: buildTeamSetup(room.guest_club!),
      seed: ["multiplayer-view", room.id].join(":"),
    }),
    [room.id, room.host_club, room.guest_club],
  );
  const sim = useMemo(() => new WorkerMatchView(setups.home, setups.away), [setups]);
  const [quality, setQuality] = useState<Quality>(() => detectQuality() as Quality);
  const [showChat, setShowChat] = useState(false);
  const [asking, setAsking] = useState(false);
  const [authorityStatus, setAuthorityStatus] = useState<AuthorityConnectionStatus>("disconnected");
  const socketClientRef = useRef<AuthoritativeMatchSocketClient | null>(null);
  const [pendingForfeit, setPendingForfeit] = useState<number | null>(null);
  const [camera, setCamera] = useState<CameraMode>("broadcast");
  const [snap, setSnap] = useState({ minute: 0, hg: 0, ag: 0, finished: false });
  const published = useRef(false);
  const authoritativeResult = useRef(false);
  const controllerRef = useRef<LiveMatchController | null>(null);
  const publishRetry = useRef<number | null>(null);
  const onlineRef = useRef(online);
  const connection = getLiveRoomConnectionState(online);
  onlineRef.current = online;

  useEffect(() => {
    const controller = createLiveMatchController({
      ...setups,
      // Match the version pinned at room creation. Historical rooms stay
      // on their original contact model until officially finalized.
      contactPhysicsRevision: room.contact_physics_revision === 2 ? 2 : undefined,
      view: sim,
      onSnapshot: (view) => {
        if (authoritativeResult.current || room.settlement_authority === "websocket") return;
        setSnap({
          minute: view.minute(),
          hg: view.stats.home.goals,
          ag: view.stats.away.goals,
          finished: view.finished,
        });
      },
      onFinished: (view) => {
        if (authoritativeResult.current || room.settlement_authority === "websocket") return;
        setSnap({
          minute: view.minute(),
          hg: view.stats.home.goals,
          ag: view.stats.away.goals,
          finished: true,
        });
      },
    });
    controllerRef.current = controller;
    controller.pause(document.hidden || !onlineRef.current);
    const onVisibility = () => controller.pause(document.hidden || !onlineRef.current);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      controller.dispose();
      controllerRef.current = null;
    };
  }, [setups, sim, room.contact_physics_revision, room.settlement_authority]);

  useEffect(() => {
    if (
      room.settlement_authority === "websocket" ||
      !online ||
      !isHost ||
      !snap.finished ||
      published.current
    )
      return;
    let disposed = false;
    let attempts = 0;
    const publish = async () => {
      published.current = true;
      let retryReason: string | null = null;
      try {
        const { finishMatchRoom } = await import("@/lib/multiplayer.functions");
        const result = await finishMatchRoom({ data: { roomId: room.id } });
        if (result.ok || disposed) return;
        retryReason = result.reason;
      } catch (error) {
        if (disposed) return;
        reportSilent("multiplayer.operation", error, {
          classification: "fatal",
          feature: "rooms",
          phase: "finish",
          dedupeKey: "room-finish",
        });
      }
      published.current = false;
      if (attempts++ < 4) {
        const retryDelay = retryReason === "settling" ? MATCH_SETTLEMENT_LEASE_MS + 1000 : 3000;
        publishRetry.current = window.setTimeout(() => {
          publishRetry.current = null;
          if (!disposed && !published.current) void publish();
        }, retryDelay);
      }
    };
    void publish();
    return () => {
      disposed = true;
      if (publishRetry.current !== null) {
        window.clearTimeout(publishRetry.current);
        publishRetry.current = null;
      }
      // A request may still be resolving while the browser goes offline. Let a
      // fresh effect retry after reconnection; the server-side settling claim
      // remains the single authority if the earlier request also reaches it.
      published.current = false;
    };
  }, [online, snap.finished, isHost, room.id, room.settlement_authority]);

  useEffect(() => {
    if (room.settlement_authority !== "websocket" || !online || room.status === "done") return;
    const gateway = import.meta.env["VITE_MATCH_AUTHORITY_WS_BASE"] as string | undefined;
    if (!gateway) {
      setAuthorityStatus("unavailable");
      return;
    }
    let disposed = false;
    let client: AuthoritativeMatchSocketClient;
    try {
      client = new AuthoritativeMatchSocketClient({
        gatewayUrl: new URL(`/rooms/${room.id}/socket`, gateway).toString(),
        pageOrigin: window.location.origin,
        roomId: room.id,
        issueTicket: async () => {
          const { getMatchSeatTicket } = await import("@/lib/multiplayer-tickets.functions");
          const result = await getMatchSeatTicket({ data: { roomId: room.id } });
          if (!result.ok) throw new Error("match ticket unavailable");
          return result.ticket;
        },
        onStatus: (status) => {
          if (disposed) return;
          setAuthorityStatus(status);
          if (status === "connected") {
            client.sendCommand({ kind: "ready", payload: { ready: true } });
          } else {
            setPendingForfeit(null);
          }
        },
        onEvent: (event) => {
          if (disposed) return;
          if (event.kind === "ready" || event.kind === "snapshot") {
            authoritativeResult.current = true;
            if (event.snapshot.phase === "finalized") setPendingForfeit(null);
            setSnap({
              minute: event.snapshot.publicState.minute,
              hg: event.snapshot.publicState.score.home,
              ag: event.snapshot.publicState.score.away,
              finished: event.snapshot.phase === "finalized",
            });
          } else if (event.kind === "final") {
            authoritativeResult.current = true;
            controllerRef.current?.pause(true);
            setPendingForfeit(null);
            setSnap((current) => ({
              minute: current.minute,
              hg: event.receipt.result.homeGoals,
              ag: event.receipt.result.awayGoals,
              finished: true,
            }));
          } else if (event.kind === "nack") {
            setPendingForfeit((pending) => (pending === event.sequence ? null : pending));
          }
        },
      });
    } catch {
      setAuthorityStatus("unavailable");
      return;
    }
    socketClientRef.current = client;
    client.start();
    return () => {
      disposed = true;
      socketClientRef.current = null;
      client.dispose();
    };
  }, [online, room.id, room.settlement_authority, room.status]);

  useEffect(() => {
    if (authoritativeResult.current) return;
    controllerRef.current?.pause(connection.pausePresentation || document.hidden);
  }, [connection.pausePresentation]);

  useEffect(() => {
    if (room.status !== "done") return;
    authoritativeResult.current = true;
    setPendingForfeit(null);
    controllerRef.current?.pause(true);

    const state = room.state;
    if (typeof state !== "object" || state === null || Array.isArray(state)) return;
    const homeGoals = state["hg"];
    const awayGoals = state["ag"];
    if (
      typeof homeGoals !== "number" ||
      !Number.isInteger(homeGoals) ||
      typeof awayGoals !== "number" ||
      !Number.isInteger(awayGoals)
    ) {
      return;
    }
    setSnap({ minute: room.minute, hg: homeGoals, ag: awayGoals, finished: true });
  }, [room.minute, room.state, room.status]);

  const exitLiveRoom = () => {
    if (room.settlement_authority === "websocket" && !snap.finished) {
      if (pendingForfeit === null) {
        const sequence = socketClientRef.current?.sendTrackedCommand({
          kind: "forfeit",
          payload: { confirmed: true },
        });
        setPendingForfeit(sequence ?? null);
      }
      return;
    }
    onExit();
  };

  const home = CLUBS[room.host_club]!;
  const away = CLUBS[room.guest_club!]!;
  const authoritative = room.settlement_authority === "websocket";
  // Only a result the server already sent can be left without losing anything.
  const settled = authoritative && snap.finished;

  return (
    <main
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      className="relative h-dvh w-full overflow-hidden bg-background"
    >
      <Stadium3D sim={sim} mode={camera} quality={quality} showStartupOverlay />
      <h1 className="sr-only">{fillMessage(copy.title, { home: home.name, away: away.name })}</h1>
      <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-3">
        <div className="flex w-full max-w-md items-center gap-2 rounded-lg border border-border bg-card px-3 py-2">
          <Crest club={home} size={26} detail="simple" />
          <span>{home.short}</span>
          <span className="mx-auto text-2xl tabular-nums">
            {snap.hg} : {snap.ag}
          </span>
          <span>{away.short}</span>
          <Crest club={away} size={26} detail="simple" />
          <span className="rounded-sm bg-primary px-2 text-sm tabular-nums text-primary-foreground">
            {snap.minute}'
          </span>
        </div>
      </div>
      {connection.notice ? (
        <div
          role="status"
          aria-live="assertive"
          className="absolute inset-0 z-30 grid place-items-center bg-background/90 px-4 text-center"
        >
          <div className="max-w-sm rounded-xl border border-border bg-card p-6">
            <WifiOff className="mx-auto mb-3 text-warning" size={28} aria-hidden="true" />
            <h2 className="font-display text-lg">{copy.offline}</h2>
            <p className="mt-2 text-muted-foreground">{copy.offlineHint}</p>
          </div>
        </div>
      ) : null}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 grid justify-items-center gap-2 *:pointer-events-auto">
        {showChat ? (
          <aside
            aria-label={copy.chatLabel}
            className="max-h-[50dvh] w-full max-w-sm overflow-y-auto rounded-xl border border-border bg-card p-3 sm:justify-self-end"
          >
            <RoomChat roomId={room.id} userId={userId} />
          </aside>
        ) : null}
        {leaveError ? (
          <Alert variant="destructive" className="max-w-md">
            <AlertContent>{multiplayerRoomMessages(lang)[leaveError]}</AlertContent>
          </Alert>
        ) : null}
        {asking && !settled ? (
          <div
            role="group"
            aria-label={copy.leave}
            className="w-full max-w-md rounded-xl border border-border bg-card p-4"
          >
            <p role="status">
              {authoritative
                ? copy.leaveForfeits
                : snap.finished
                  ? copy.leaveUnconfirmed
                  : copy.leaveCloses}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="destructive"
                disabled={!online || (authoritative && authorityStatus !== "connected")}
                onClick={() => {
                  setAsking(false);
                  exitLiveRoom();
                }}
              >
                {copy.leaveYes}
              </Button>
              <Button type="button" variant="outline" onClick={() => setAsking(false)}>
                {copy.stay}
              </Button>
            </div>
          </div>
        ) : null}
        <p
          role="status"
          aria-live="polite"
          className="max-w-md rounded-lg border border-border bg-card px-3 py-2 text-center text-sm text-muted-foreground"
        >
          {authoritative
            ? authorityStatus === "connected"
              ? copy.authorityConnected
              : authorityStatus === "unavailable"
                ? copy.authorityUnavailable
                : copy.authorityConnecting
            : copy.previewNotice}
        </p>
        {authoritative && authorityStatus === "unavailable" ? (
          <Link to="/dashboard" className={buttonVariants({ variant: "outline" })}>
            {copy.backToDashboard}
          </Link>
        ) : null}
        <div className="flex flex-wrap justify-center gap-1 rounded-xl border border-border bg-card p-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              setCamera((c) =>
                c === "broadcast" ? "tactical" : c === "tactical" ? "fan" : "broadcast",
              )
            }
          >
            {copy.camera}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={showChat}
            onClick={() => setShowChat((current) => !current)}
          >
            <MessageSquare aria-hidden="true" />
            {copy.chat}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={fillMessage(copy.quality, { level: copy[`quality_${quality}`] })}
            onClick={() =>
              setQuality((current) =>
                current === "alta" ? "media" : current === "media" ? "baixa" : "alta",
              )
            }
          >
            {copy[`quality_${quality}`]}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-expanded={settled ? undefined : asking}
            loading={leaving || pendingForfeit !== null}
            disabled={!online || (authoritative && !settled && authorityStatus !== "connected")}
            onClick={() => (settled ? onExit() : setAsking(true))}
          >
            {!online
              ? copy.reconnecting
              : pendingForfeit !== null
                ? copy.authorityForfeitPending
                : snap.finished
                  ? copy.finish
                  : copy.leave}
          </Button>
        </div>
      </div>
    </main>
  );
}
