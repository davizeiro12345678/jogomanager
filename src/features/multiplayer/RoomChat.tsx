import { Flag, Send, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { roomChatMessages } from "@/i18n/room-chat-messages";
import * as supabaseClientModule from "@/integrations/supabase/client";
import { canJoinRoomChat } from "@/lib/room-chat-access";
import { appendRoomChatMessage } from "@/lib/room-chat-messages";

type RoomChatMessage = { id: string; text: string; senderId: string; createdAt: string };

type RoomChatStatus = "checking" | "ready" | "unavailable";

const ROOM_CHAT_MAX_TEXT_LENGTH = 200;
const ROOM_CHAT_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseRoomChatMessage(payload: unknown): RoomChatMessage | null {
  if (typeof payload !== "object" || payload === null) return null;
  const record = payload as Record<string, unknown>;
  const keys = Object.keys(record);
  if (
    keys.length !== 4 ||
    !keys.includes("id") ||
    !keys.includes("text") ||
    !keys.includes("senderId") ||
    !keys.includes("createdAt")
  )
    return null;
  const rawId = record["id"];
  const rawText = record["text"];
  const senderId = record["senderId"];
  const createdAt = record["createdAt"];
  if (
    typeof rawId !== "string" ||
    typeof rawText !== "string" ||
    typeof senderId !== "string" ||
    typeof createdAt !== "string"
  )
    return null;
  if (
    rawId.length > 100 ||
    rawId.trim() !== rawId ||
    !ROOM_CHAT_ID_PATTERN.test(rawId) ||
    rawText.length < 1 ||
    rawText.length > ROOM_CHAT_MAX_TEXT_LENGTH ||
    rawText.trim() !== rawText
  ) {
    return null;
  }
  if (!ROOM_CHAT_ID_PATTERN.test(senderId) || !Number.isFinite(Date.parse(createdAt))) return null;
  return { id: rawId, text: rawText, senderId, createdAt };
}

/** Private real-time chat of one room; nothing is stored. */
export function RoomChat({ roomId, userId }: { roomId: string; userId: string }) {
  const { t, lang } = useT();
  const copy = roomChatMessages(lang);
  const [msgs, setMsgs] = useState<RoomChatMessage[]>([]);
  const [text, setText] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [status, setStatus] = useState<RoomChatStatus>("checking");
  const chanRef = useRef<ReturnType<typeof supabaseClientModule.supabase.channel> | null>(null);
  const pendingSend = useRef<{ text: string; id: string } | null>(null);
  const sendingRef = useRef(false);
  const [sending, setSending] = useState(false);
  const [hideOpponent, setHideOpponent] = useState(false);

  useEffect(() => {
    const client = Object.hasOwn(supabaseClientModule, "getConfiguredSupabaseClient")
      ? supabaseClientModule.getConfiguredSupabaseClient()
      : supabaseClientModule.supabase;
    if (!client) {
      setStatus("unavailable");
      return;
    }
    let disposed = false;
    setMsgs([]);
    setFeedback(null);
    setStatus("checking");

    const stop = () => {
      if (disposed) return;
      disposed = true;
      const ch = chanRef.current;
      chanRef.current = null;
      if (ch) void client.removeChannel(ch);
    };

    const joinRoomChat = async () => {
      try {
        const {
          data: { user },
          error: authError,
        } = await client.auth.getUser();
        if (disposed) return;
        if (authError || !user || user.id !== userId) {
          setStatus("unavailable");
          return;
        }

        const { data: membership, error: membershipError } = await client
          .from("match_rooms")
          .select("id, host_id, guest_id, status")
          .eq("id", roomId)
          .or(`host_id.eq.${user.id},guest_id.eq.${user.id}`)
          .in("status", ["open", "ready", "live", "settling"])
          .maybeSingle();
        if (disposed) return;
        if (membershipError || !membership || !canJoinRoomChat(membership, user.id)) {
          setStatus("unavailable");
          return;
        }

        // The UI check improves feedback; realtime.messages RLS is the security boundary.
        await client.realtime.setAuth();
      } catch {
        if (!disposed) setStatus("unavailable");
        return;
      }
      if (disposed) return;

      const ch = client.channel(`room-chat-${roomId}`, {
        config: { private: true, broadcast: { self: true } },
      });
      chanRef.current = ch;
      ch.on("broadcast", { event: "msg" }, ({ payload }) => {
        if (disposed) return;
        const message = parseRoomChatMessage(payload);
        if (!message) return;
        setMsgs((current) => appendRoomChatMessage(current, message));
      }).subscribe((channelStatus) => {
        if (disposed) return;
        if (channelStatus === "SUBSCRIBED") {
          setStatus("ready");
          return;
        }
        if (
          channelStatus === "CHANNEL_ERROR" ||
          channelStatus === "TIMED_OUT" ||
          channelStatus === "CLOSED"
        ) {
          setStatus("unavailable");
          stop();
        }
      });
    };

    void joinRoomChat();
    return stop;
  }, [roomId, userId]);

  /** The server explains a refusal in Portuguese; the other languages use its reason. */
  function translatedRefusal(result: { reason: string; until?: string | null }) {
    if (featureMessageLanguage(lang) === "pt") return null;
    if (result.reason === "blocked") return copy.blocked;
    if (result.reason !== "muted" || !result.until) return null;
    const time = new Date(result.until).toLocaleString(featureMessageLanguage(lang), {
      dateStyle: "short",
      timeStyle: "short",
    });
    return fillMessage(copy.muted, { time });
  }

  function send() {
    const value = text.trim();
    const channel = chanRef.current;
    if (
      !value ||
      value.length > ROOM_CHAT_MAX_TEXT_LENGTH ||
      status !== "ready" ||
      !channel ||
      sendingRef.current
    ) {
      return;
    }
    setFeedback(null);
    sendingRef.current = true;
    setSending(true);
    // Reuse the same client ID after an uncertain response.
    if (!pendingSend.current || pendingSend.current.text !== value)
      pendingSend.current = { text: value, id: crypto.randomUUID() };
    const clientMessageId = pendingSend.current.id;
    void import("@/lib/chat.functions")
      .then(({ sendRoomChatMessage }) =>
        sendRoomChatMessage({ data: { roomId, text: value, clientMessageId } }),
      )
      .then((result) => {
        if (result.ok) {
          if (pendingSend.current?.id === clientMessageId) pendingSend.current = null;
          setText((current) => (current === value ? "" : current));
          return;
        }
        setFeedback(
          translatedRefusal(result) ??
            result.message ??
            (result.reason === "rate_limited"
              ? copy.tooFast
              : result.reason === "room_unavailable"
                ? copy.unavailable
                : t("screen.error")),
        );
      })
      .catch(() => {
        setFeedback(t("screen.error"));
      })
      .finally(() => {
        sendingRef.current = false;
        setSending(false);
      });
  }

  const notice =
    status === "checking"
      ? copy.checking
      : status === "unavailable"
        ? copy.unavailable
        : msgs.length === 0
          ? copy.empty
          : null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 className="font-display text-base">{copy.heading}</h2>
        <div className="flex flex-wrap items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={hideOpponent ? copy.showOpponent : copy.hideOpponent}
            onClick={() => setHideOpponent((previous) => !previous)}
          >
            {hideOpponent ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
            {hideOpponent ? copy.show : copy.hide}
          </Button>
          <a
            href={`/contato?reportRoom=${encodeURIComponent(roomId)}`}
            aria-label={copy.reportLabel}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <Flag aria-hidden />
            {copy.report}
          </a>
        </div>
      </div>
      <div
        role="log"
        aria-live="polite"
        aria-label={copy.heading}
        tabIndex={0}
        className="my-2 max-h-40 space-y-1 overflow-y-auto"
      >
        {notice ? (
          <p className="text-sm text-muted-foreground">{notice}</p>
        ) : (
          msgs
            .filter((m) => !hideOpponent || m.senderId === userId)
            .map((m) => (
              <p key={`${m.senderId}:${m.id}`} className="break-words">
                <span className="text-sm text-muted-foreground">
                  {m.senderId === userId ? copy.you : copy.opponent}:{" "}
                </span>
                {m.text}
              </p>
            ))
        )}
      </div>
      {hideOpponent ? (
        <p role="status" className="mb-2 text-sm text-muted-foreground">
          {copy.hidden}
        </p>
      ) : null}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
        className="flex items-center gap-2"
      >
        <Field label={copy.message} hideLabel className="flex-1 gap-0">
          <Input
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={copy.message}
            maxLength={ROOM_CHAT_MAX_TEXT_LENGTH}
            autoComplete="off"
            disabled={status !== "ready"}
            readOnly={sending}
          />
        </Field>
        <Button
          type="submit"
          size="icon"
          aria-label={copy.send}
          disabled={status !== "ready"}
          loading={sending}
        >
          {sending ? null : <Send aria-hidden />}
        </Button>
      </form>
      {feedback ? (
        <Alert variant="destructive" role="alert" className="mt-2">
          <AlertContent>{feedback}</AlertContent>
        </Alert>
      ) : null}
    </div>
  );
}
