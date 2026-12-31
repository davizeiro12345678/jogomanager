/** Holds the place of a part of the editor while it arrives. */
export function EditorPartSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="min-h-40 animate-pulse rounded-xl border border-border bg-card"
    />
  );
}
