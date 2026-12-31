import type { ReactNode } from "react";

/** A player, what the service would change, and the button that buys it, if he can have it. */
export function ServiceRow({
  name,
  detail,
  children,
}: {
  name: string;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <li>
      <span className="min-w-0 flex-1">
        <strong>{name}</strong>
        <small>{detail}</small>
      </span>
      {children}
    </li>
  );
}
