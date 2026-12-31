import { ChevronDown } from "lucide-react";
import { type ReactNode, useState } from "react";

/**
 * What can be read later, closed. The inside is built, and asks for what it
 * needs, only the first time it is opened; after that it stays.
 */
export function FoldedMore({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  const [opened, setOpened] = useState(false);
  return (
    <details
      className="file-more"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
      }}
    >
      <summary>
        <span className="min-w-0 flex-1">
          <strong>{title}</strong>
          {hint ? <small>{hint}</small> : null}
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      {opened ? children : null}
    </details>
  );
}
