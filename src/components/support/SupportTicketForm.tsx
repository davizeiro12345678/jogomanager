import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Alert, AlertContent, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import { submitSupportTicket } from "@/lib/support.functions";
import { openModerationCaseFromReport } from "@/lib/moderation-review.functions";
import {
  SUPPORT_CATEGORIES,
  SupportTicketInput,
  type SupportCategory,
  type SupportTicketRequest,
} from "@/lib/support-input";
import { reportPrefill, reportRoomFromSearch } from "@/lib/support-report-context";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { supportMessages } from "@/i18n/support-messages";

const OUTCOMES = {
  queued: ["queuedTitle", "queuedDetail"],
  delivered: ["deliveredTitle", "deliveredDetail"],
  delivery_failed: ["failedTitle", "failedDetail"],
} as const;
const REFUSALS = {
  unavailable: "unavailable",
  rate_limited: "rateLimited",
  verification_required: "verification",
  error: "error",
} as const;

export function SupportTicketForm() {
  const { lang } = useT();
  const copy = supportMessages(lang);
  const userId = useAuthUserId();
  const submit = useServerFn(submitSupportTicket);
  const openReportCase = useServerFn(openModerationCaseFromReport);
  const reportRoomId =
    typeof window !== "undefined" ? reportRoomFromSearch(window.location.search) : null;
  const report = reportPrefill(reportRoomId, copy);
  const reportSubject = report?.subject ?? "";
  const reportMessage = report?.message ?? "";
  /** What the form wrote by itself; only that changes with the language. */
  const prefilled = useRef({ subject: reportSubject, message: reportMessage });
  const [formOwner, setFormOwner] = useState(userId);
  const [category, setCategory] = useState<SupportCategory>(report?.category ?? "gameplay");
  const [subject, setSubject] = useState(reportSubject);
  const [message, setMessage] = useState(reportMessage);
  const [attempt, setAttempt] = useState<SupportTicketRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [ticket, setTicket] = useState<{ id: string; status: keyof typeof OUTCOMES } | null>(null);
  const identity = useRef({ owner: userId, generation: 0 });
  if (identity.current.owner !== userId)
    identity.current = { owner: userId, generation: identity.current.generation + 1 };
  useEffect(() => {
    setCategory(report?.category ?? "gameplay");
    setAttempt(null);
    setSubject(prefilled.current.subject);
    setMessage(prefilled.current.message);
    setTicket(null);
    setBusy(false);
    setNotice("");
    setFormOwner(userId);
  }, [userId, report?.category]);
  useEffect(() => {
    const previous = prefilled.current;
    prefilled.current = { subject: reportSubject, message: reportMessage };
    setSubject((current) => (current === previous.subject ? reportSubject : current));
    setMessage((current) => (current === previous.message ? reportMessage : current));
  }, [reportSubject, reportMessage]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || ticket) return;
    const token = identity.current;
    const isCurrent = () => token === identity.current;
    const raw = attempt ?? {
      requestId: crypto.randomUUID(),
      category,
      subject: subject.trim(),
      message: message.trim(),
    };
    const parsed = SupportTicketInput.safeParse(raw);
    if (!parsed.success) {
      setNotice(copy.invalid);
      return;
    }
    const data = parsed.data;
    setAttempt(data);
    setBusy(true);
    setNotice("");
    try {
      const result = await submit({ data });
      if (!isCurrent()) return;
      if (result.ok) {
        setTicket({ id: result.ticketId, status: result.status });
        // The existing support ticket survives regardless of the optional,
        // disabled-by-default human moderation case routing. The backend
        // independently derives the subject from room membership.
        if (data.category === "report" && reportRoomId) {
          try {
            await openReportCase({ data: { ticketId: result.ticketId, roomId: reportRoomId } });
          } catch {
            // Case routing is best-effort while the staging service is disabled.
          }
        }
      } else {
        setNotice(copy[REFUSALS[result.reason]]);
        if (result.reason !== "error") setAttempt(null);
      }
    } catch {
      if (isCurrent()) setNotice(copy.connectionError);
    } finally {
      if (isCurrent()) setBusy(false);
    }
  }

  // The page around the form may be in another language.
  const language = { lang: featureMessageLanguage(lang), dir: "ltr" } as const;
  if (userId === undefined || formOwner !== userId)
    return (
      <p role="status" {...language}>
        {copy.checking}
      </p>
    );
  if (!userId)
    return (
      <div {...language} className="grid justify-items-start gap-4">
        <p>{copy.signedOut}</p>
        <Link to="/auth" search={{ next: "/contato" }} className={buttonVariants()}>
          {copy.signIn}
        </Link>
      </div>
    );
  if (ticket) {
    const [title, detail] = OUTCOMES[ticket.status];
    return (
      <div {...language} className="grid justify-items-start gap-4">
        <Alert variant={ticket.status === "delivery_failed" ? "warning" : "success"}>
          <AlertContent>
            <AlertTitle>{copy[title]}</AlertTitle>
            <p className="break-all">
              {copy.protocol} <span className="font-mono">{ticket.id}</span>
            </p>
            <AlertDescription>{copy[detail]}</AlertDescription>
          </AlertContent>
        </Alert>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setTicket(null);
            setAttempt(null);
            setSubject("");
            setMessage("");
          }}
        >
          {copy.another}
        </Button>
      </div>
    );
  }
  const locked = busy || attempt !== null;
  return (
    <form {...language} onSubmit={send} className="grid justify-items-start gap-4">
      <Field label={copy.category} disabled={locked} className="w-full">
        <NativeSelect
          value={category}
          onChange={(event) => setCategory(event.target.value as SupportCategory)}
        >
          {SUPPORT_CATEGORIES.map((value) => (
            <option key={value} value={value}>
              {copy[value]}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label={copy.subject} disabled={locked} className="w-full">
        <Input
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          required
          minLength={5}
          maxLength={120}
          placeholder={copy.subjectPlaceholder}
        />
      </Field>
      <Field label={copy.message} hint={copy.privacyNotice} disabled={locked} className="w-full">
        <Textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          required
          minLength={20}
          maxLength={4000}
          rows={6}
          placeholder={copy.messagePlaceholder}
        />
      </Field>
      {notice ? (
        <Alert variant="destructive">
          <AlertContent>{notice}</AlertContent>
        </Alert>
      ) : null}
      <Button type="submit" size="lg" loading={busy}>
        {busy ? copy.submitting : attempt ? copy.retry : copy.submit}
      </Button>
    </form>
  );
}
