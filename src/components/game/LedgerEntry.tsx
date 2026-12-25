import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { type Tone, toneClass } from "@/components/ui/hud-tone";

/** One figure on the ruled line: name, number, and maybe a word on it and the detail. */
export function LedgerEntry({
  to,
  label,
  value,
  tone,
  note,
  hint,
}: {
  /** With a page the whole entry is a link to it. */
  to?: "/league" | "/board" | "/finances" | "/squad";
  label: string;
  value: ReactNode;
  tone?: Tone | undefined;
  note?: string | undefined;
  hint?: string;
}) {
  const content = (
    <>
      <span className="file-ledger-label">{label}</span>
      <span className="file-ledger-value">
        <span className={tone && !note ? `${toneClass[tone]} text-tone` : undefined}>{value}</span>
        {note ? <small className={tone ? toneClass[tone] : undefined}>{note}</small> : null}
      </span>
      {hint ? <span className="file-ledger-hint">{hint}</span> : null}
    </>
  );
  return to ? (
    <Link to={to} className="file-ledger-entry">
      {content}
    </Link>
  ) : (
    <div className="file-ledger-entry">{content}</div>
  );
}
