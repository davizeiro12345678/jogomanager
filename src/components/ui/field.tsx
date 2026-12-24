import { CircleAlert, LoaderCircle } from "lucide-react";
import { useId, useMemo, type ReactNode } from "react";

import { FieldContext, type FieldControl } from "@/components/ui/field-context";
import { cn } from "@/lib/utils";

/**
 * A labelled control. Input, Textarea and NativeSelect placed inside pick up
 * the id, the description, and the invalid, waiting and disabled states.
 */
export function Field({
  label,
  hint,
  error,
  busy = false,
  disabled = false,
  hideLabel = false,
  className,
  children,
}: {
  label: string;
  hint?: string;
  /** Present only while the value is not accepted; says how to fix it. */
  error?: string | undefined;
  busy?: boolean;
  disabled?: boolean;
  /** Keeps the name for screen readers when the layout already explains it. */
  hideLabel?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const control = useMemo<FieldControl>(
    () => ({
      id,
      describedBy:
        [error ? errorId : "", hint ? hintId : ""].filter(Boolean).join(" ") || undefined,
      invalid: Boolean(error),
      busy,
      disabled,
    }),
    [id, error, errorId, hint, hintId, busy, disabled],
  );
  return (
    <FieldContext.Provider value={control}>
      <div className={cn("grid min-w-0 content-start gap-1", className)}>
        <label
          htmlFor={id}
          className={cn(
            "flex items-center gap-2 text-sm font-medium",
            hideLabel && "sr-only",
            disabled && "text-muted-foreground",
          )}
        >
          {label}
          {busy ? (
            <LoaderCircle
              aria-hidden="true"
              className="size-4 animate-spin text-muted-foreground motion-reduce:animate-none"
            />
          ) : null}
        </label>
        {children}
        {error ? (
          <p id={errorId} role="alert" className="flex items-start gap-2 text-sm text-danger">
            <CircleAlert aria-hidden="true" className="mt-1 size-4 shrink-0" />
            {error}
          </p>
        ) : null}
        {hint ? (
          <p id={hintId} className="text-sm text-muted-foreground">
            {hint}
          </p>
        ) : null}
      </div>
    </FieldContext.Provider>
  );
}
