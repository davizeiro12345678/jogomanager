/**
 * The three moments when there is no content to show: waiting, nothing there,
 * and something went wrong. Cards, tables, tabs and dialogs accept the same
 * `state` value, so a screen says what happened once and never draws its own.
 *
 *  - waiting is announced to screen readers and keeps the space;
 *  - empty says why, and what to do about it;
 *  - an error explains, offers another try and hides the technical detail.
 *
 * Alone on a page they are a panel. Inside a card (`screen-state` in
 * career-screens.css) they are one line of it, with the way out at its end.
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
        <div key={i} aria-hidden="true" className="h-12 animate-pulse rounded-lg bg-muted/60" />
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
        "screen-state screen-empty flex flex-col items-center justify-center px-6 py-8 text-center",
        className,
      )}
      role="status"
    >
      <span aria-hidden="true" className="text-3xl text-muted-foreground">
        {icon ?? <Inbox size={32} strokeWidth={1.5} />}
      </span>
      {/* The display face closes the dot of the i at this size. */}
      <p className="mt-3 text-lg font-bold">{title}</p>
      {hint ? <p className="mt-1 max-w-sm text-sm text-muted-foreground">{hint}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

interface ErrorPanelProps {
  title?: string;
  hint?: string;
  detail?: string;
  onRetry?: () => void;
  retryLabel?: string;
}

/** `inside` a card the page keeps its own main button, so this one is quiet. */
function Problem({
  title,
  hint,
  detail,
  onRetry,
  retryLabel,
  inside = false,
}: ErrorPanelProps & { inside?: boolean }) {
  const { t } = useT();
  return (
    <div
      role="alert"
      className="screen-state flex flex-col items-center rounded-xl border border-danger/40 bg-danger/5 px-6 py-8 text-center"
    >
      <span aria-hidden="true" className="text-danger">
        <TriangleAlert size={32} strokeWidth={1.5} />
      </span>
      <p className="mt-3 text-lg font-bold">{title ?? t("screen.error")}</p>
      {hint ? <p className="mt-1 max-w-sm text-sm text-muted-foreground">{hint}</p> : null}
      {onRetry ? (
        <div className="mt-4">
          <Button type="button" variant={inside ? "outline" : "default"} onClick={onRetry}>
            {retryLabel ?? t("common.retry")}
          </Button>
        </div>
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

/** Recoverable error: explains, retries, and tucks the technical detail away. */
export function ErrorPanel(props: ErrorPanelProps) {
  return <Problem {...props} />;
}

/** Draws whichever state a card, a table or an open tab was given. */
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
  return <Problem {...error} inside />;
}
