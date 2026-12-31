import { Link } from "@tanstack/react-router";
import { Copy, LogOut, Play } from "lucide-react";
import { useEffect, useState } from "react";

import { Crest } from "@/components/game/Crest";
import { SectionCard } from "@/components/game/screen-parts";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState } from "@/components/ui/content-state";
import { CLUBS } from "@/game/data/leagues";
import { multiplayerAvailabilityMessages } from "@/i18n/multiplayer-availability-messages";
import { multiplayerRoomMessages } from "@/i18n/multiplayer-room-messages";
import { useT } from "@/i18n/provider";
import { isSettlementLeaseExpired } from "@/lib/multiplayer-settlement";
import type { MultiplayerRoomRecord as Room } from "@/lib/multiplayer.functions";
import { reportSilent } from "@/lib/silent-errors";
import { RoomChat } from "./RoomChat";
import { officialScore } from "./room-score";
import { useRoomSettlement } from "./use-room-settlement";

/** The room outside the match: waiting for the start, for the score, and the end. */
export function WaitingRoom({
  room,
  userId,
  online,
  finished,
  leaving,
  leaveError,
  onFinished,
  onRoom,
  onLeave,
  onClose,
}: {
  room: Room;
  userId: string;
  online: boolean;
  /** The match is over on this screen and waits for the official score. */
  finished: boolean;
  leaving: boolean;
  leaveError: "leaveSettling" | "leaveFailed" | null;
  onFinished: (roomId: string) => void;
  onRoom: (room: Room) => void;
  onLeave: () => void;
  onClose: () => void;
}) {
  const { lang } = useT();
  const text = multiplayerRoomMessages(lang);
  const [copied, setCopied] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startFailed, setStartFailed] = useState(false);
  const isHost = room.host_id === userId;
  const settlement = useRoomSettlement(room, finished, online);
  const settling = room.status === "settling";
  /** The last status before the room closed: a match may never have started. */
  const [before, setBefore] = useState(room.status);
  if (room.status !== "done" && room.status !== before) setBefore(room.status);

  // If the server gives up and puts the room back to live, the match is still over.
  const over = settling && room.settlement_authority !== "websocket";
  useEffect(() => {
    if (over) onFinished(room.id);
  }, [onFinished, over, room.id]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  function copyCode() {
    void navigator.clipboard
      ?.writeText(room.code)
      .then(() => setCopied(true))
      .catch(() => undefined);
  }

  async function start() {
    setStarting(true);
    setStartFailed(false);
    try {
      const { startMatchRoom } = await import("@/lib/multiplayer.functions");
      const result = await startMatchRoom({ data: { roomId: room.id } });
      if (result.ok) onRoom(result.room);
      else setStartFailed(true);
    } catch (error) {
      reportSilent("multiplayer.operation", error, {
        classification: "fatal",
        feature: "rooms",
        phase: "start",
        dedupeKey: "room-start",
      });
      setStartFailed(true);
    }
    setStarting(false);
  }

  if (room.status === "done") {
    const score = officialScore(room);
    const back = (
      <Button type="button" onClick={onClose}>
        {text.back}
      </Button>
    );
    if (!score) {
      const early = before === "open" || before === "ready";
      return (
        <EmptyState
          title={text.closed}
          hint={early ? text.closedEarly : text.closedHint}
          action={back}
        />
      );
    }
    const margin = (score.home - score.away) * (isHost ? 1 : -1);
    return (
      <SectionCard title={text.finished}>
        <p role="status" className="font-display text-2xl">
          {margin > 0 ? text.won : margin < 0 ? text.lost : text.draw}
        </p>
        <ul className="my-4 divide-y divide-border">
          <Side clubId={room.host_club} label={text.host} text={text} value={score.home} />
          <Side clubId={room.guest_club} label={text.guest} text={text} value={score.away} />
        </ul>
        {back}
      </SectionCard>
    );
  }

  const confirming = settling || finished;
  const note = confirming ? text.leaveUnconfirmed : isHost ? null : text.leaveCloses;
  const problem = leaveError ? text[leaveError] : startFailed ? text.startFailed : null;
  return (
    <SectionCard
      title={text.title}
      action={
        <Button
          type="button"
          variant="ghost"
          loading={leaving}
          disabled={!online || (settling && !isSettlementLeaseExpired(room.updated_at))}
          onClick={onLeave}
        >
          <LogOut aria-hidden="true" />
          {text.leave}
        </Button>
      }
    >
      {problem ? (
        <Alert variant="destructive" className="mb-4">
          <AlertContent>{problem}</AlertContent>
        </Alert>
      ) : null}
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <p>
          <span className="block text-sm text-muted-foreground">{text.code}</span>
          <span className="font-mono text-3xl">{room.code}</span>
        </p>
        <Button type="button" variant="outline" onClick={copyCode}>
          <Copy aria-hidden="true" />
          <span aria-live="polite">{copied ? text.copied : text.copy}</span>
        </Button>
      </div>
      <ul className="my-4 divide-y divide-border">
        <Side clubId={room.host_club} label={text.host} text={text} value={text.ready} />
        <Side
          clubId={room.guest_club}
          label={text.guest}
          text={text}
          value={room.guest_club ? text.ready : ""}
        />
      </ul>
      {!online ? (
        // The page keeps this screen offline only for a match waiting for its score.
        <>
          <p role="status" className="text-muted-foreground">
            {text.offline}
          </p>
          <Link
            to="/partida-rapida"
            className={buttonVariants({ variant: "outline", className: "mt-4" })}
          >
            {multiplayerAvailabilityMessages(lang).quickMatchAction}
          </Link>
        </>
      ) : settlement.failed ? (
        <Alert variant="destructive">
          <AlertContent>{text.confirmFailed}</AlertContent>
          <Button type="button" variant="outline" size="sm" onClick={settlement.retry}>
            {text.confirmAgain}
          </Button>
        </Alert>
      ) : (
        <p role="status" className="text-muted-foreground">
          {confirming
            ? settlement.early
              ? text.confirmLater
              : text.confirming
            : !isHost
              ? text.waitHost
              : room.guest_club
                ? text.readyHint
                : text.shareHint}
        </p>
      )}
      {note && online ? <p className="mt-2 text-sm text-muted-foreground">{note}</p> : null}
      {isHost && !confirming ? (
        <Button
          type="button"
          className="mt-4"
          loading={starting}
          disabled={!room.guest_club || room.status !== "ready"}
          onClick={() => void start()}
        >
          <Play aria-hidden="true" />
          {text.start}
        </Button>
      ) : null}
      <div className="mt-6 border-t border-border pt-4">
        <RoomChat key={`${userId}:${room.id}`} roomId={room.id} userId={userId} />
      </div>
    </SectionCard>
  );
}

function Side({
  clubId,
  label,
  text,
  value,
}: {
  clubId: string | null;
  label: string;
  text: ReturnType<typeof multiplayerRoomMessages>;
  value: string | number;
}) {
  const club = clubId ? CLUBS[clubId] : undefined;
  return (
    <li className="flex min-h-16 items-center gap-3 py-3">
      {club ? <Crest club={club} size={40} /> : null}
      <p className="min-w-0 flex-1">
        <span className="block text-sm text-muted-foreground">{label}</span>
        <span className="font-medium">
          {club?.name ?? (clubId ? text.unknownClub : text.noGuest)}
        </span>
      </p>
      <span
        className={typeof value === "number" ? "text-3xl tabular-nums" : "text-sm text-success"}
      >
        {value}
      </span>
    </li>
  );
}
