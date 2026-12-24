/**
 * The three moments when there is no content to show: waiting, nothing there,
 * and something went wrong. Cards, tables, tabs and dialogs accept the same
 * `state` value, so a screen says what happened once and never draws its own.
 *
 *  - waiting is announced to screen readers and keeps the space;
 *  - empty says why, and what to do about it;
 *  - an error explains, offers another try and hides the technical detail.
 */
import { Inbox, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/provider";
import { cn } from "@/lib/utils";

export type ContentState =
  | { kind: "loading"; label?: string; rows?: number }
  | { kind: "empty"; title: string; hint?: string; action?: ReactNode; icon?: ReactNode }
  | {
      kind: "error";
      title?: string;
      hint?: string;
      detail?: string;
      onRetry?: () => void;
      retryLabel?: string;
    };

/** Skeleton rows that hold the space and announce the wait. */
export function SkeletonRows({ rows = 4, label }: { rows?: number; label?: string }) {
  const { t } = useT();
  const loadingLabel = label ?? t("screen.loading");
  return (
    <div role="status" aria-busy="true" aria-label={loadingLabel} className="space-y-2">
      <p className="sr-only">{loadingLabel}…</p>
      {Array.from({ length: Math.max(1, Math.min(20, Math.floor(rows))) }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="h-12 animate-pulse rounded-lg bg-muted/60 motion-reduce:animate-none"
          style={{ animationDelay: `${i * 120}ms` }}
        />
      ))}
    </div>
  );
}

/** Nothing to show: what is missing, why, and one way forward. */
export function EmptyState({
  icon,
  title,
  hint,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  hint?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "screen-empty flex flex-col items-center justify-center px-6 py-8 text-center",
        className,
      )}
      role="status"
    >
      <span aria-hidden="true" className="text-3xl text-muted-foreground">
        {icon ?? <Inbox size={32} strokeWidth={1.5} />}
      </span>
      <p className="mt-3 font-display text-lg">{title}</p>
      {hint ? <p className="mt-1 max-w-sm text-sm text-muted-foreground">{hint}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** Recoverable error: explains, retries, and tucks the technical detail away. */
export function ErrorPanel({
  title,
  hint,
  detail,
  onRetry,
  retryLabel,
}: {
  title?: string;
  hint?: string;
  detail?: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  const { t } = useT();
  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-xl border border-danger/40 bg-danger/5 px-6 py-8 text-center"
    >
      <TriangleAlert aria-hidden="true" size={32} strokeWidth={1.5} className="text-danger" />
      <p className="mt-3 font-display text-lg">{title ?? t("screen.error")}</p>
      {hint ? <p className="mt-1 max-w-sm text-sm text-muted-foreground">{hint}</p> : null}
      {onRetry ? (
        <Button type="button" onClick={onRetry} className="mt-4">
          {retryLabel ?? t("common.retry")}
        </Button>
      ) : null}
      {detail ? (
        <details className="mt-3 max-w-full text-start text-sm text-muted-foreground">
          <summary className="inline-flex min-h-11 cursor-pointer items-center underline-offset-4 hover:underline">
            {t("screen.technicalDetail")}
          </summary>
          <pre className="mt-2 max-w-full overflow-x-auto rounded-lg bg-muted/40 p-3">{detail}</pre>
        </details>
      ) : null}
    </div>
  );
}

/** Draws whichever state a container was given. */
export function StatePanel({ state }: { state: ContentState }) {
  if (state.kind === "loading") {
    const { kind: _kind, ...loading } = state;
    return <SkeletonRows {...loading} />;
  }
  if (state.kind === "empty") {
    const { kind: _kind, ...empty } = state;
    return <EmptyState {...empty} />;
  }
  const { kind: _kind, ...error } = state;
  return <ErrorPanel {...error} />;
}
