import { Link } from "@tanstack/react-router";
import { RefreshCw, Swords, WifiOff } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Crest } from "@/components/game/Crest";
import { LeagueField } from "@/components/game/creation-parts";
import { ScreenHeader, SectionCard } from "@/components/game/screen-parts";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState, SkeletonRows } from "@/components/ui/content-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { officialScore } from "@/features/multiplayer/room-score";
import { BUNDLED_LEAGUES, CLUBS } from "@/game/data/leagues";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import { useOnline } from "@/hooks/useOnline";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { multiplayerAvailabilityMessages } from "@/i18n/multiplayer-availability-messages";
import {
  multiplayerLobbyMessages,
  type MultiplayerLobbyText,
} from "@/i18n/multiplayer-lobby-messages";
import { useT } from "@/i18n/provider";
import { getConfiguredSupabaseClient, supabase } from "@/integrations/supabase/client";
import { readMultiplayerRoomQuery } from "@/lib/multiplayer-room-query";
import type { MultiplayerRoomRecord as Room, RoomActionResult } from "@/lib/multiplayer.functions";
import { reportSilent } from "@/lib/silent-errors";

const LiveRoom = lazy(() =>
  import("@/features/multiplayer/LiveRoom").then((module) => ({ default: module.LiveRoom })),
);
const WaitingRoom = lazy(() =>
  import("@/features/multiplayer/WaitingRoom").then((module) => ({ default: module.WaitingRoom })),
);
const MatchmakingPanel = lazy(() =>
  import("@/features/multiplayer/MatchmakingPanel").then((module) => ({
    default: module.MatchmakingPanel,
  })),
);

/** What the server answers when it refuses a room, in the player's words. */
const REFUSALS: Record<string, keyof MultiplayerLobbyText> = {
  rate_limited: "rateLimited",
  too_many_rooms: "tooManyRooms",
  verification_required: "verifyEmail",
  invalid_club: "invalidClub",
  room_unavailable: "roomTaken",
  join_failed: "joinFailed",
  code_failed: "codeFailed",
  code_not_found: "codeNotFound",
};

function reportRoom(phase: string, dedupeKey: string, error: unknown) {
  reportSilent("multiplayer.operation", error, {
    classification: "fatal",
    feature: "rooms",
    phase,
    dedupeKey,
  });
}

export function MultiplayerPage() {
  const userId = useAuthUserId();
  const text = multiplayerLobbyMessages(useT().lang);
  if (!getConfiguredSupabaseClient()) return <SignedOut canSignIn={false} />;
  if (userId === undefined)
    return (
      <Shell>
        <SkeletonRows label={text.loading} />
      </Shell>
    );
  if (!userId) return <SignedOut canSignIn />;
  return <MultiplayerAccount key={userId} userId={userId} />;
}

function SignedOut({ canSignIn }: { canSignIn: boolean }) {
  const copy = multiplayerAvailabilityMessages(useT().lang);
  const action = buttonVariants({ className: "justify-self-start" });
  return (
    <Shell oneAvailable={canSignIn}>
      <p>{canSignIn ? copy.signIn : copy.signInUnavailable}</p>
      {canSignIn ? (
        <Link to="/auth" search={{ next: "/multiplayer" }} className={action}>
          {copy.signInAction}
        </Link>
      ) : (
        <Link to="/partida-rapida" className={action}>
          {copy.quickMatchAction}
        </Link>
      )}
    </Shell>
  );
}

/** Where an action was asked for; its refusal is shown in the same place. */
type Place = "create" | "code" | "rooms";

function MultiplayerAccount({ userId }: { userId: string }) {
  const { t, lang } = useT();
  const text = multiplayerLobbyMessages(lang);
  const online = useOnline();
  const [room, setRoom] = useState<Room | null>(null);
  /** The room whose match is over here and waits for the official score. */
  const [finished, setFinished] = useState<string | null>(null);
  /** Last time the room was seen before the kick-off, on this device's clock. */
  const lobbyAt = useRef(0);
  const [rooms, setRooms] = useState<{ open: Room[]; history: Room[] } | null>(null);
  const [roomsFailed, setRoomsFailed] = useState(false);
  const [leagueId, setLeagueId] = useState(BUNDLED_LEAGUES[0]!.id);
  const [club, setClub] = useState(BUNDLED_LEAGUES[0]!.clubs[0]!.id);
  const [joinCode, setJoinCode] = useState("");
  /** The running request: a place, or the id of the room being joined. */
  const [busy, setBusy] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<{ place: Place; reason: string } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState<"leaveSettling" | "leaveFailed" | null>(null);

  const refresh = useCallback(async () => {
    if (!userId || !online) return;
    try {
      const [roomsResult, mineResult] = await Promise.all([
        supabase
          .from("match_rooms")
          .select("*")
          .eq("status", "open")
          .eq("server_seeded", true)
          .is("guest_id", null)
          .order("created_at", { ascending: false })
          .limit(12),
        supabase
          .from("match_rooms")
          .select("*")
          .or(`host_id.eq.${userId},guest_id.eq.${userId}`)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);
      const available = readMultiplayerRoomQuery(roomsResult);
      const mine = readMultiplayerRoomQuery(mineResult);
      const list = (mine ?? []) as unknown as Room[];
      const active = list.find((r) => r.status !== "done");
      setRooms({
        open: (available ?? []) as unknown as Room[],
        history: list.filter(officialScore),
      });
      setRoomsFailed(false);
      setRoom((cur) => cur ?? active ?? null);
    } catch (error) {
      reportRoom("refresh", "rooms-refresh", error);
      setRoomsFailed(true);
    }
  }, [online, userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // The current room follows the server in real time.
  useEffect(() => {
    const roomId = room?.id;
    if (!roomId || !online) return;
    let disposed = false;
    let inFlight = false;
    const revalidateRoom = async () => {
      if (disposed || inFlight) return;
      inFlight = true;
      try {
        const result = await supabase
          .from("match_rooms")
          .select("*")
          .eq("id", roomId)
          .maybeSingle();
        const data = readMultiplayerRoomQuery(result);
        if (!disposed && data) setRoom(data as unknown as Room);
      } catch (error) {
        if (!disposed) reportRoom("refresh", "room-revalidate", error);
      } finally {
        inFlight = false;
      }
    };
    const channel = supabase
      .channel(`room-${roomId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "match_rooms", filter: `id=eq.${roomId}` },
        (payload) => {
          if (!disposed) setRoom(payload.new as unknown as Room);
        },
      )
      .subscribe();
    // A lost connection recovers by itself: the room is read again regularly.
    void revalidateRoom();
    const timer = window.setInterval(() => void revalidateRoom(), 8000);
    return () => {
      disposed = true;
      void supabase.removeChannel(channel);
      window.clearInterval(timer);
    };
  }, [online, room?.id]);

  useEffect(() => {
    if (room?.status === "ready") lobbyAt.current = Date.now();
  }, [room]);

  const openMatchedRoom = useCallback(
    async (roomId: string): Promise<boolean> => {
      if (!online) return false;
      const { data, error: lookupError } = await supabase
        .from("match_rooms")
        .select("*")
        .eq("id", roomId)
        .eq("server_seeded", true)
        .eq("status", "live")
        .maybeSingle();
      if (lookupError || !data || (data.host_id !== userId && data.guest_id !== userId))
        return false;
      setRoom(data as unknown as Room);
      return true;
    },
    [online, userId],
  );

  /** One request at a time. The room opens only when the server accepts it. */
  async function attempt(
    place: Place,
    request: () => Promise<RoomActionResult>,
    id: string = place,
  ) {
    if (busy) return;
    setBusy(id);
    setRefusal(null);
    const result = await request();
    setBusy(null);
    if (result.ok) return setRoom(result.room);
    setRefusal({ place, reason: result.reason });
    if (place === "rooms") void refresh();
  }

  const createRoom = () =>
    attempt("create", async () => {
      try {
        const { createMatchRoom } = await import("@/lib/multiplayer.functions");
        return await createMatchRoom({ data: { hostClub: club } });
      } catch (error) {
        reportRoom("create", "room-create", error);
        return { ok: false, reason: "create_failed" };
      }
    });

  async function joinRoom(roomId: string): Promise<RoomActionResult> {
    try {
      const { joinMatchRoom } = await import("@/lib/multiplayer.functions");
      return await joinMatchRoom({ data: { roomId, guestClub: club } });
    } catch (error) {
      reportRoom("join", "room-join", error);
      return { ok: false, reason: "join_failed" };
    }
  }

  const joinByCode = () =>
    attempt("code", async () => {
      try {
        const result = await supabase
          .from("match_rooms")
          .select("*")
          .eq("code", joinCode.trim().toUpperCase())
          .eq("status", "open")
          .eq("server_seeded", true)
          .maybeSingle();
        const data = readMultiplayerRoomQuery(result);
        return data ? await joinRoom(data.id) : { ok: false, reason: "code_not_found" };
      } catch (error) {
        reportRoom("join", "room-lookup", error);
        return { ok: false, reason: "code_failed" };
      }
    });

  function closeRoom() {
    setLeaveError(null);
    setRoom(null);
    void refresh();
  }

  async function leave() {
    if (!room || leaving) return;
    setLeaving(true);
    setLeaveError(null);
    let reason: string | null = null;
    try {
      const { leaveMatchRoom } = await import("@/lib/multiplayer.functions");
      const result = await leaveMatchRoom({ data: { roomId: room.id } });
      if (!result.ok) reason = result.reason;
    } catch (error) {
      reportRoom("leave", "room-leave", error);
      reason = "leave_failed";
    }
    setLeaving(false);
    if (reason) setLeaveError(reason === "settling" ? "leaveSettling" : "leaveFailed");
    else closeRoom();
  }

  const waiting = room && (
    <Shell>
      <Suspense fallback={<SkeletonRows label={text.loading} />}>
        <WaitingRoom
          key={`${userId}:${room.id}`}
          room={room}
          userId={userId}
          online={online}
          finished={finished === room.id}
          leaving={leaving}
          leaveError={leaveError}
          onFinished={setFinished}
          onRoom={setRoom}
          onLeave={() => void leave()}
          onClose={closeRoom}
        />
      </Suspense>
    </Shell>
  );
  if (waiting && finished === room.id) return waiting;

  if (room && room.status === "live" && room.guest_club) {
    return (
      <Suspense
        fallback={
          <main className="grid h-dvh place-items-center bg-background px-6 text-center">
            <p role="status" className="text-muted-foreground">
              {t("common.loading")}
            </p>
          </main>
        }
      >
        <LiveRoom
          room={room}
          userId={userId}
          lobbyAt={lobbyAt.current}
          online={online}
          leaving={leaving}
          leaveError={leaveError}
          onFinished={setFinished}
          onExit={() => {
            void leave();
          }}
        />
      </Suspense>
    );
  }

  if (!online) {
    return (
      <Shell>
        <EmptyState
          icon={<WifiOff size={32} strokeWidth={1.5} />}
          title={text.offline}
          hint={text.offlineHint}
          action={
            <Link to="/partida-rapida" className={buttonVariants()}>
              {multiplayerAvailabilityMessages(lang).quickMatchAction}
            </Link>
          }
        />
      </Shell>
    );
  }

  if (waiting) return waiting;

  const league = BUNDLED_LEAGUES.find((l) => l.id === leagueId) ?? BUNDLED_LEAGUES[0]!;
  const picked = league.clubs.find((c) => c.id === club) ?? league.clubs[0]!;
  const clubName = (id: string | null) => (id && CLUBS[id]?.name) || text.unknownClub;
  const problem = (place: Place) =>
    refusal?.place === place ? text[REFUSALS[refusal.reason] ?? "createFailed"] : undefined;
  const refused = (place: Place) =>
    problem(place) ? (
      <Alert variant="destructive" className="mb-4">
        <AlertContent>{problem(place)}</AlertContent>
      </Alert>
    ) : null;

  return (
    <Shell>
      <SectionCard title={text.clubTitle}>
        {refused("create")}
        <div className="grid gap-4 sm:grid-cols-2">
          <LeagueField
            label={text.league}
            leagues={BUNDLED_LEAGUES}
            value={league.id}
            onValueChange={(id) => {
              setLeagueId(id);
              setClub(BUNDLED_LEAGUES.find((l) => l.id === id)!.clubs[0]!.id);
            }}
          />
          <Field label={text.club}>
            <NativeSelect value={picked.id} onChange={(event) => setClub(event.target.value)}>
              {league.clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <Crest club={picked} size={48} />
          <Button
            type="button"
            loading={busy === "create"}
            disabled={Boolean(busy) && busy !== "create"}
            onClick={() => void createRoom()}
          >
            {text.create}
          </Button>
          <p className="text-sm text-muted-foreground">{text.createHint}</p>
        </div>
      </SectionCard>

      <SectionCard title={text.codeTitle}>
        <form
          className="flex flex-wrap items-start gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void joinByCode();
          }}
        >
          <Field label={text.code} error={problem("code")} className="w-full sm:w-64">
            <Input
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
              maxLength={8}
              required
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="font-mono"
            />
          </Field>
          <Button
            type="submit"
            variant="outline"
            className="w-full sm:mt-6 sm:w-auto"
            loading={busy === "code"}
            disabled={Boolean(busy) && busy !== "code"}
          >
            {text.enterCode}
          </Button>
        </form>
      </SectionCard>

      <Suspense fallback={null}>
        <MatchmakingPanel clubId={picked.id} online={online} onMatched={openMatchedRoom} />
      </Suspense>

      <SectionCard
        title={text.rooms}
        action={
          <Button type="button" variant="ghost" onClick={() => void refresh()}>
            <RefreshCw aria-hidden="true" />
            {text.refresh}
          </Button>
        }
        state={
          roomsFailed
            ? { kind: "error", title: text.roomsFailed, hint: text.roomsFailedHint }
            : !rooms
              ? { kind: "loading", label: text.loading, rows: 3 }
              : rooms.open.length === 0 && !problem("rooms")
                ? { kind: "empty", title: text.empty, hint: text.emptyHint }
                : undefined
        }
      >
        {refused("rooms")}
        <ul className="divide-y divide-border">
          {rooms?.open.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-3">
              {CLUBS[r.host_club] ? (
                <Crest club={CLUBS[r.host_club]!} size={32} detail="simple" />
              ) : null}
              <p className="min-w-0 flex-1">
                <span className="block truncate font-medium">{clubName(r.host_club)}</span>
                <span className="font-mono text-sm text-muted-foreground">{r.code}</span>
              </p>
              <Button
                type="button"
                variant="outline"
                aria-label={fillMessage(text.joinRoom, {
                  code: r.code,
                  club: clubName(r.host_club),
                })}
                loading={busy === r.id}
                disabled={Boolean(busy) && busy !== r.id}
                onClick={() => void attempt("rooms", () => joinRoom(r.id), r.id)}
              >
                {text.join}
              </Button>
            </li>
          ))}
        </ul>
      </SectionCard>

      {rooms?.history.length ? (
        <SectionCard title={text.history}>
          <ul className="divide-y divide-border">
            {rooms.history.map((r) => {
              const score = officialScore(r)!;
              return (
                <li key={r.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3">
                  <span className="tabular-nums">
                    {fillMessage(text.result, {
                      home: clubName(r.host_club),
                      hg: score.home,
                      ag: score.away,
                      away: clubName(r.guest_club),
                    })}
                  </span>
                  <span className="font-mono text-sm text-muted-foreground">{r.code}</span>
                </li>
              );
            })}
          </ul>
        </SectionCard>
      ) : null}
    </Shell>
  );
}

function Shell({ children, oneAvailable = true }: { children: ReactNode; oneAvailable?: boolean }) {
  const { lang } = useT();
  const copy = multiplayerAvailabilityMessages(lang);
  return (
    <main
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      // Flat cards, as on the other pages outside the career shell.
      className="min-h-dvh px-4 py-8 [--gradient-surface:none] [--shadow-elegant:none]"
    >
      <div className="mx-auto grid max-w-4xl grid-cols-[minmax(0,1fr)] gap-6">
        <ScreenHeader
          icon={<Swords className="text-primary" />}
          title={copy.title}
          description={copy.intro}
        />
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium">
              {oneAvailable ? copy.oneAvailable : copy.oneUnavailable}
            </dt>
            <dd className="text-muted-foreground">{copy.oneDescription}</dd>
          </div>
          <div>
            <dt className="font-medium">{copy.twoPending}</dt>
            <dd className="text-muted-foreground">{copy.unavailable}</dd>
          </div>
        </dl>
        {children}
        <Link
          to="/dashboard"
          className={buttonVariants({ variant: "link", className: "justify-self-start px-0" })}
        >
          {copy.backToDashboard}
        </Link>
      </div>
    </main>
  );
}
