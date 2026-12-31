import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import * as supabaseClientModule from "@/integrations/supabase/client";
import { chatPanelMessages } from "@/i18n/chat-panel-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-catalog";
import { useT } from "@/i18n/provider";
import { useSignedIn } from "@/hooks/useCareer";
import { sendChatMessage } from "@/lib/chat.functions";
import { reportChatMessage as submitChatReport } from "@/lib/community.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, ErrorPanel, SkeletonRows } from "./screen-kit";

interface ChatMessage {
  id: string;
  user_id: string;
  display_name: string;
  body: string;
  hidden: boolean;
  created_at: string;
}

type ChatConnectionStatus = "connecting" | "connected" | "disconnected";

type ChatSendFailure = {
  ok: false;
  reason: "blocked" | "muted" | "rate_limited" | "invalid_length" | "error";
  message?: string;
  /** When a mute ends. Null: it does not. */
  until?: string | null;
};

const FAILURES = {
  blocked: "blockedText",
  muted: "muted",
  rate_limited: "tooFast",
  invalid_length: "tooLong",
  error: "sendFailed",
} as const;

function chatSendFailureMessage(result: ChatSendFailure | null, lang: Lang): string {
  const words = chatPanelMessages(lang);
  if (!result) return words.sendFailed;
  // The server explains the rule, or until when, in Portuguese only.
  if (result.message && featureMessageLanguage(lang) === "pt") return result.message;
  if (result.reason === "muted" && result.until === null) return words.banned;
  return words[FAILURES[result.reason]];
}

const BLOCKED_KEY = "manager3d.chat.blockedUsers";
const REPORTED_KEY = "manager3d.chat.reportedMessages";

function readIds(key: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch {
    return new Set();
  }
}

function writeIds(key: string, ids: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(ids)));
  } catch {
    /* ignore quota errors */
  }
}

const UNITS = [
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
] as const;

function relativeTime(iso: string, locale: string): string {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  const [unit, size] = UNITS.find(([, length]) => seconds >= length) ?? (["minute", 60] as const);
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" }).format(
    -Math.floor(seconds / size),
    unit,
  );
}

/**
 * Sala de chat global reutilizável: usada na página /chat e também dentro da
 * partida, numa gaveta. `next` define para onde voltar após o login.
 */
export function ChatPanel({ next = "/chat" }: { next?: string }) {
  const { t, lang } = useT();
  const words = chatPanelMessages(lang);
  const locale = featureMessageLanguage(lang);
  const signedIn = useSignedIn();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  /** A list was read once: a later read that fails leaves it on screen. */
  const listed = useRef(false);
  const [connectionStatus, setConnectionStatus] = useState<ChatConnectionStatus>("connecting");
  const [refresh, setRefresh] = useState(0);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "status" | "error";
    message: string;
    /** Who was just blocked. Undone here: over the match, a press on the notice closes the chat. */
    blocked?: string;
  } | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<Set<string>>(new Set());
  const [reported, setReported] = useState<Set<string>>(new Set());
  const [reporting, setReporting] = useState<Set<string>>(new Set());
  const reportsInFlight = useRef(new Set<string>());
  const logRef = useRef<HTMLDivElement | null>(null);
  /** Reading what came before: a new message must not pull the list away. */
  const [behind, setBehind] = useState(false);
  const atEnd = useRef(true);

  useEffect(() => {
    setBlockedUsers(readIds(BLOCKED_KEY));
    setReported(readIds(REPORTED_KEY));
  }, []);

  useEffect(() => {
    const client = Object.hasOwn(supabaseClientModule, "getConfiguredSupabaseClient")
      ? supabaseClientModule.getConfiguredSupabaseClient()
      : supabaseClientModule.supabase;
    if (!signedIn || !client) return;
    void client.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (user) setUserId(user.id);
    });
  }, [signedIn]);

  const loadMessages = useCallback(async () => {
    const client = Object.hasOwn(supabaseClientModule, "getConfiguredSupabaseClient")
      ? supabaseClientModule.getConfiguredSupabaseClient()
      : supabaseClientModule.supabase;
    if (!client) {
      setLoadError(false);
      setLoading(false);
      return;
    }
    try {
      const { data, error } = await client
        .from("chat_messages")
        .select("id, user_id, display_name, body, hidden, created_at")
        .eq("hidden", false)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) {
        setLoadError(!listed.current);
        setLoading(false);
        return;
      }
      const rows = ((data ?? []) as ChatMessage[]).reverse();
      const newestRead = rows.at(-1)?.created_at ?? "";
      // What arrived while this was being read is not in it yet.
      setMessages((prev) =>
        [...rows, ...prev.filter((m) => m.created_at > newestRead)].slice(-200),
      );
      listed.current = true;
      setLoadError(false);
      setLoading(false);
    } catch {
      setLoadError(!listed.current);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const client = Object.hasOwn(supabaseClientModule, "getConfiguredSupabaseClient")
      ? supabaseClientModule.getConfiguredSupabaseClient()
      : supabaseClientModule.supabase;
    if (!signedIn || !client) {
      setLoading(false);
      setConnectionStatus("disconnected");
      return;
    }
    let alive = true;
    setLoading(true);
    setLoadError(false);
    setConnectionStatus("connecting");
    void loadMessages();

    const channel = client
      .channel("chat_messages_room")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        (payload) => {
          const row = payload.new as ChatMessage;
          if (row.hidden) return;
          setMessages((prev) =>
            prev.some((m) => m.id === row.id) ? prev : [...prev, row].slice(-200),
          );
        },
      )
      .subscribe((status) => {
        if (!alive) return;
        setConnectionStatus(status === "SUBSCRIBED" ? "connected" : "disconnected");
        // The channel only brings what is sent from now on, also when it returns after a drop.
        if (status === "SUBSCRIBED") void loadMessages();
      });

    return () => {
      alive = false;
      void client.removeChannel(channel);
    };
  }, [signedIn, refresh, loadMessages]);

  // Only the list moves. Scrolling an element into view would move the page too.
  const toEnd = useCallback(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, []);
  const visibleMessages = useMemo(
    () => messages.filter((m) => !blockedUsers.has(m.user_id) && !reported.has(m.id)),
    [messages, blockedUsers, reported],
  );
  // A message that leaves the list, or one that is hidden, is not a new one.
  const newest = visibleMessages.at(-1)?.created_at ?? "";
  const newestSeen = useRef("");
  useEffect(() => {
    const arrived = newest > newestSeen.current;
    if (arrived) newestSeen.current = newest;
    if (atEnd.current) toEnd();
    else if (arrived) setBehind(true);
  }, [visibleMessages, newest, toEnd]);

  const send = useCallback(async () => {
    const body = draft.trim();
    if (!body || sending) return;
    // O servidor sempre decide e registra a infração; sem isso o bloqueio
    // local impediria a contagem que leva ao silenciamento progressivo.
    setSending(true);
    setFeedback({ kind: "status", message: words.sending });
    // Envio pelo servidor: a identidade vem do token verificado (não do
    // navegador) e há moderação, silenciamento e limite por minuto.
    const result = await sendChatMessage({ data: { body } }).catch(() => null);
    setSending(false);
    if (!result || !result.ok) {
      const message = chatSendFailureMessage(result, lang);
      setFeedback({ kind: "error", message });
      toast.error(message);
      return;
    }
    setDraft("");
    setFeedback({ kind: "status", message: words.sent });
    atEnd.current = true;
    // O tempo real pode atrasar; recarrega para a própria mensagem aparecer já.
    void loadMessages();
  }, [draft, sending, loadMessages, words, lang]);

  const deleteMessage = useCallback(
    async (id: string) => {
      const { error } = await supabaseClientModule.supabase
        .from("chat_messages")
        .delete()
        .eq("id", id);
      if (error) {
        setFeedback({ kind: "error", message: words.removeFailed });
        toast.error(words.removeFailed);
        return;
      }
      setMessages((prev) => prev.filter((m) => m.id !== id));
      setFeedback({ kind: "status", message: words.removed });
    },
    [words],
  );

  const reportMessage = useCallback(
    async (id: string) => {
      if (reportsInFlight.current.has(id)) return;
      reportsInFlight.current.add(id);
      setReporting(new Set(reportsInFlight.current));
      const result = await submitChatReport({
        data: {
          messageId: id,
          reason: "Mensagem denunciada pelo participante do chat",
        },
      }).catch(() => null);
      reportsInFlight.current.delete(id);
      setReporting(new Set(reportsInFlight.current));
      if (!result?.ok) {
        setFeedback({ kind: "error", message: words.reportFailed });
        toast.error(words.reportFailed);
        return;
      }
      setReported((prev) => {
        const nextIds = new Set(prev).add(id);
        writeIds(REPORTED_KEY, nextIds);
        return nextIds;
      });
      setFeedback({ kind: "status", message: words.reported });
      toast.success(words.reported);
    },
    [words],
  );

  const unblock = useCallback((ids: Iterable<string>) => {
    setBlockedUsers((prev) => {
      const kept = new Set(prev);
      for (const id of ids) kept.delete(id);
      writeIds(BLOCKED_KEY, kept);
      return kept;
    });
    setFeedback(null);
  }, []);

  const blockUser = useCallback(
    (id: string) => {
      setBlockedUsers((prev) => {
        const nextIds = new Set(prev).add(id);
        writeIds(BLOCKED_KEY, nextIds);
        return nextIds;
      });
      setFeedback({ kind: "status", message: words.blockedUser, blocked: id });
      toast.success(words.blockedUser);
    },
    [words],
  );

  if (signedIn === null) {
    return <SkeletonRows rows={3} label={words.loading} />;
  }

  if (!signedIn) {
    return (
      <div className="px-4 py-6 text-center">
        <p className="text-sm text-muted-foreground">{words.signInHint}</p>
        <Button asChild className="mt-4">
          <Link to="/auth" search={{ next }}>
            {words.signIn}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {connectionStatus === "connecting" ? (
        <p role="status" className="mb-2 text-xs text-muted-foreground">
          {words[connectionStatus]}
        </p>
      ) : connectionStatus === "disconnected" ? (
        <div
          role="alert"
          className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-muted-foreground"
        >
          <span>{words[connectionStatus]}</span>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setRefresh((value) => value + 1)}
            className="text-primary"
          >
            {t("common.retry")}
          </Button>
        </div>
      ) : (
        <p role="status" className="sr-only">
          {words[connectionStatus]}
        </p>
      )}

      <div
        ref={logRef}
        role="log"
        tabIndex={0}
        onScroll={({ currentTarget: log }) => {
          atEnd.current = log.scrollHeight - log.scrollTop - log.clientHeight < 48;
          if (atEnd.current) setBehind(false);
        }}
        aria-label={t("nav.chat")}
        aria-live="polite"
        aria-busy={loading}
        className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-border/60 surface-card p-4"
      >
        {loading ? (
          <SkeletonRows label={words.loading} />
        ) : loadError ? (
          <ErrorPanel hint={words.loadFailed} onRetry={() => setRefresh((value) => value + 1)} />
        ) : visibleMessages.length === 0 ? (
          <EmptyState
            title={messages.length > 0 ? words.allHidden : words.empty}
            hint={messages.length > 0 ? words.allHiddenHint : words.emptyHint}
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {visibleMessages.map((m) => (
              <li key={m.id} className="group flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-sm font-semibold text-primary">
                    {m.display_name}
                  </span>
                  <time dateTime={m.created_at} className="shrink-0 text-xs text-muted-foreground">
                    {relativeTime(m.created_at, locale)}
                  </time>
                </div>
                <p dir="auto" className="break-words text-sm text-foreground">
                  {m.body}
                </p>
                <div className="flex gap-1">
                  {m.user_id === userId ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => void deleteMessage(m.id)}
                      className="min-h-11 text-xs text-destructive"
                    >
                      {words.remove}
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={reporting.has(m.id)}
                        aria-busy={reporting.has(m.id)}
                        onClick={() => void reportMessage(m.id)}
                        className="min-h-11 text-xs text-muted-foreground"
                      >
                        {reporting.has(m.id) ? words.sending : words.report}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => blockUser(m.user_id)}
                        className="min-h-11 text-xs text-muted-foreground"
                      >
                        {words.block}
                      </Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {behind ? (
        <Button
          type="button"
          variant="secondary"
          className="mt-2 self-center"
          onClick={() => {
            toEnd();
            setBehind(false);
          }}
        >
          {words.toLatest}
        </Button>
      ) : null}

      {blockedUsers.size > 0 ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>{fillMessage(words.blockedCount, { n: blockedUsers.size })}</span>
          <Button type="button" variant="ghost" onClick={() => unblock(blockedUsers)}>
            {words.unblockAll}
          </Button>
        </div>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        aria-busy={sending}
        className="mt-3 flex items-end gap-2"
      >
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder={words.placeholder}
          className="min-h-11 flex-1 resize-none"
          maxLength={500}
          aria-label={words.message}
        />
        <Button type="submit" disabled={sending || !draft.trim()} aria-busy={sending}>
          {sending ? words.sending : words.send}
        </Button>
      </form>
      {feedback ? (
        <p
          role={feedback.kind === "error" ? "alert" : "status"}
          aria-live={feedback.kind === "error" ? "assertive" : "polite"}
          className={`mt-2 text-sm ${feedback.kind === "error" ? "text-destructive" : "text-muted-foreground"}`}
        >
          {feedback.message}
        </p>
      ) : null}
      {feedback?.blocked ? (
        <Button
          type="button"
          variant="ghost"
          className="self-start"
          onClick={() => unblock([feedback.blocked!])}
        >
          {words.undo}
        </Button>
      ) : null}
    </div>
  );
}

Object.assign(ChatPanel, { chatSendFailureMessage });
