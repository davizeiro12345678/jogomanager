import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState, SkeletonRows } from "@/components/ui/content-state";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { moderationReviewMessages } from "@/i18n/moderation-review-messages";
import { useT } from "@/i18n/provider";
import { mayShowModerationData } from "@/lib/moderation-identity";
import type { ModerationReviewResult } from "@/lib/moderation-review-input";
import {
  decideModerationAppeal,
  decideModerationCase,
  listOpenModerationCases,
  listOwnModerationDecisions,
  listPendingModerationAppeals,
  submitModerationAppeal,
} from "@/lib/moderation-review.functions";
import { CONTATO_PATH, MODERATION_ANCHOR } from "@/lib/public-route-paths";

type CaseDecision = "dismissed" | "warning" | "temporary_mute";
type AppealDecision = "upheld" | "overturned";
type OwnDecision = {
  caseId: string;
  decision: CaseDecision;
  createdAt: string;
  appealState: "open" | AppealDecision | null;
};
type ReviewCase = {
  caseId: string;
  roomId: string;
  reporterId: string;
  subjectId: string;
  state: "open";
  revision: number;
  createdAt: string;
  subject: string;
  report: string;
};
type PendingAppeal = {
  appealId: string;
  caseId: string;
  appellantId: string;
  message: string;
  createdAt: string;
};
type Failure = "unavailable" | "verification" | "queryFailed";

/**
 * On-demand review surface. The backend never returns another player's
 * decision history, moderator access requires private allowlisting, and all
 * mutations are server-side with authenticated caller identity.
 */
export function ModerationReviewCenter() {
  const { lang } = useT();
  const copy = moderationReviewMessages(lang);
  const userId = useAuthUserId();
  const listMine = useServerFn(listOwnModerationDecisions);
  const listCases = useServerFn(listOpenModerationCases);
  const listAppeals = useServerFn(listPendingModerationAppeals);
  const submitAppeal = useServerFn(submitModerationAppeal);
  const resolveCase = useServerFn(decideModerationCase);
  const resolveAppeal = useServerFn(decideModerationAppeal);
  /** Null until the server accepts the query for this account. */
  const [own, setOwn] = useState<OwnDecision[] | null>(null);
  const [cases, setCases] = useState<ReviewCase[]>([]);
  const [appeals, setAppeals] = useState<PendingAppeal[]>([]);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null);
  /** The case or appeal whose form is open: one at a time. */
  const [openForm, setOpenForm] = useState<string | null>(null);
  const request = useRef<{ caseId: string; message: string; requestId: string } | null>(null);
  // Private review data belongs to one authenticated identity. A login switch
  // must hide previous results immediately, before effects or fetches settle.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const currentUser = useRef(userId);
  useEffect(() => {
    currentUser.current = userId;
    request.current = null;
    setOwn(null);
    setCases([]);
    setAppeals([]);
    setFailure(null);
    setOpenForm(null);
    setBusy(false);
    setNotice(null);
    setLoadedFor(null);
  }, [userId]);

  const load = useCallback(async () => {
    if (!userId) return;
    const [mine, pending, reviews] = await Promise.allSettled([
      listMine({ data: { limit: 20 } }),
      listCases({ data: { limit: 20 } }),
      listAppeals({ data: { limit: 20 } }),
    ]);
    if (currentUser.current !== userId) return;
    if (mine.status === "fulfilled" && mine.value.ok) {
      setOwn(mine.value.entries);
      setFailure(null);
    } else if (mine.status === "fulfilled" && !mine.value.ok) {
      setFailure(
        mine.value.reason === "unavailable"
          ? "unavailable"
          : mine.value.reason === "verification_required"
            ? "verification"
            : "queryFailed",
      );
    } else setFailure("queryFailed");
    setCases(pending.status === "fulfilled" && pending.value.ok ? pending.value.entries : []);
    setAppeals(reviews.status === "fulfilled" && reviews.value.ok ? reviews.value.entries : []);
    setLoadedFor(userId);
  }, [userId, listMine, listCases, listAppeals]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Sends one decision or appeal; an answer for a previous account is dropped. */
  async function send(
    action: () => Promise<ModerationReviewResult>,
    saved: string,
    failed: string,
  ) {
    if (busy) return;
    const requestedFor = userId;
    setBusy(true);
    setNotice(null);
    try {
      const result = await action();
      if (currentUser.current !== requestedFor) return;
      if (!result.ok) throw new Error(result.reason);
      request.current = null;
      setOpenForm(null);
      setNotice({ text: saved, failed: false });
      await load();
    } catch {
      if (currentUser.current === requestedFor) setNotice({ text: failed, failed: true });
    } finally {
      if (currentUser.current === requestedFor) setBusy(false);
    }
  }

  function sendAppeal(caseId: string, message: string) {
    // The same text for the same case keeps its id, so a retry is not a second appeal.
    if (request.current?.caseId !== caseId || request.current.message !== message)
      request.current = { caseId, message, requestId: crypto.randomUUID() };
    const { requestId } = request.current;
    void send(
      () => submitAppeal({ data: { caseId, requestId, message } }),
      copy.appealReceived,
      copy.appealFailed,
    );
  }

  const language = { lang: featureMessageLanguage(lang), dir: "ltr" } as const;
  if (userId === null)
    return (
      <Link
        {...language}
        id="moderation-sign-in"
        to="/auth"
        search={{ next: `${CONTATO_PATH}#${MODERATION_ANCHOR}` }}
        className={buttonVariants()}
      >
        {copy.signIn}
      </Link>
    );
  if (!mayShowModerationData(userId, loadedFor)) return <SkeletonRows label={copy.loading} />;

  const form = { copy, busy, onCancel: () => setOpenForm(null) };
  return (
    <section {...language} id="moderation-panel" aria-label={copy.title} className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">{copy.description}</p>
        <Button type="button" variant="outline" disabled={busy} onClick={() => void load()}>
          {copy.refresh}
        </Button>
      </div>
      {notice ? (
        <Alert variant={notice.failed ? "destructive" : "success"}>
          <AlertContent>{notice.text}</AlertContent>
        </Alert>
      ) : null}
      {failure ? (
        <Alert variant={failure === "queryFailed" ? "destructive" : "info"}>
          <AlertContent>{copy[failure]}</AlertContent>
        </Alert>
      ) : null}
      {own ? (
        <Queue title={copy.ownTitle} empty={copy.empty}>
          {own.map((item) => (
            <li key={item.caseId} className="grid justify-items-start gap-2 py-4">
              <p>
                {fillMessage(copy.decision, { value: copy[`was_${item.decision}`] })}
                <br />
                {fillMessage(copy.appeal, { value: copy[`appeal_${item.appealState ?? "none"}`] })}
              </p>
              <Reference text={fillMessage(copy.case, { id: item.caseId })} />
              {item.decision === "dismissed" || item.appealState !== null ? null : openForm ===
                item.caseId ? (
                <ReasonForm
                  {...form}
                  label={copy.appealReason}
                  minLength={20}
                  maxLength={2000}
                  submit={copy.sendAppeal}
                  onSend={(message) => sendAppeal(item.caseId, message)}
                />
              ) : (
                <Button type="button" variant="outline" onClick={() => setOpenForm(item.caseId)}>
                  {copy.requestAppeal}
                </Button>
              )}
            </li>
          ))}
        </Queue>
      ) : null}
      {cases.length > 0 ? (
        <Queue title={fillMessage(copy.roomCasesTitle, { n: cases.length })}>
          {cases.map((item) => (
            <li key={item.caseId} className="grid justify-items-start gap-2 py-4">
              <p className="font-medium">{item.subject}</p>
              <p className="whitespace-pre-wrap break-words">{item.report}</p>
              <Reference text={fillMessage(copy.room, { id: item.roomId })} />
              {openForm === `case:${item.caseId}` ? (
                <ReasonForm
                  {...form}
                  label={copy.caseReason}
                  choice={{
                    label: copy.decisionLabel,
                    initial: "warning",
                    options: [
                      ["dismissed", copy.dismissed],
                      ["warning", copy.warning],
                      ["temporary_mute", copy.temporaryMute],
                    ],
                  }}
                  minLength={10}
                  maxLength={1000}
                  submit={copy.confirmDecision}
                  onSend={(note, decision) =>
                    void send(
                      () =>
                        resolveCase({
                          data: {
                            caseId: item.caseId,
                            expectedRevision: item.revision,
                            decision: decision as CaseDecision,
                            note,
                          },
                        }),
                      copy.decisionSaved,
                      copy.decisionFailed,
                    )
                  }
                />
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpenForm(`case:${item.caseId}`)}
                >
                  {copy.reviewCase}
                </Button>
              )}
            </li>
          ))}
        </Queue>
      ) : null}
      {appeals.length > 0 ? (
        <Queue title={fillMessage(copy.appealsTitle, { n: appeals.length })}>
          {appeals.map((item) => (
            <li key={item.appealId} className="grid justify-items-start gap-2 py-4">
              <p className="whitespace-pre-wrap break-words">{item.message}</p>
              <Reference text={fillMessage(copy.case, { id: item.caseId })} />
              {openForm === `appeal:${item.appealId}` ? (
                <ReasonForm
                  {...form}
                  label={copy.reviewReason}
                  choice={{
                    label: copy.reviewResult,
                    initial: "upheld",
                    options: [
                      ["upheld", copy.upheld],
                      ["overturned", copy.overturned],
                    ],
                  }}
                  minLength={10}
                  maxLength={1000}
                  submit={copy.confirmReview}
                  onSend={(note, decision) =>
                    void send(
                      () =>
                        resolveAppeal({
                          data: {
                            appealId: item.appealId,
                            decision: decision as AppealDecision,
                            note,
                          },
                        }),
                      copy.reviewSaved,
                      copy.reviewFailed,
                    )
                  }
                />
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpenForm(`appeal:${item.appealId}`)}
                >
                  {copy.reviewAppeal}
                </Button>
              )}
            </li>
          ))}
        </Queue>
      ) : null}
    </section>
  );
}

function Queue({
  title,
  empty,
  children,
}: {
  title: string;
  empty?: string;
  children: ReactNode[];
}) {
  return (
    <div>
      <h3 className="font-display text-lg">{title}</h3>
      {children.length === 0 && empty ? (
        <EmptyState title={empty} />
      ) : (
        <ul className="divide-y divide-border">{children}</ul>
      )}
    </div>
  );
}

function Reference({ text }: { text: string }) {
  return <p className="break-all text-sm text-muted-foreground">{text}</p>;
}

/** An optional choice, the reason for it and the button that sends both. */
function ReasonForm({
  copy,
  busy,
  label,
  choice,
  minLength,
  maxLength,
  submit,
  onSend,
  onCancel,
}: {
  copy: ReturnType<typeof moderationReviewMessages>;
  busy: boolean;
  label: string;
  choice?: { label: string; initial: string; options: [value: string, label: string][] };
  minLength: number;
  maxLength: number;
  submit: string;
  onSend: (reason: string, choice: string) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  const [picked, setPicked] = useState(choice?.initial ?? "");
  return (
    <form
      className="grid w-full gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSend(reason.trim(), picked);
      }}
    >
      {choice ? (
        <Field label={choice.label}>
          <NativeSelect value={picked} onChange={(event) => setPicked(event.target.value)}>
            {choice.options.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </NativeSelect>
        </Field>
      ) : null}
      <Field label={label}>
        <Textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          minLength={minLength}
          maxLength={maxLength}
          required
          rows={4}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy}>
          {submit}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          {copy.cancel}
        </Button>
      </div>
    </form>
  );
}
