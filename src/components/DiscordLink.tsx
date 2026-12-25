import { ArrowUpRight, MessageCircle } from "lucide-react";
import type { ReactNode } from "react";

import { DISCORD_INVITE } from "@/content/community";

/**
 * The shared link must not pull the full community section into public startup.
 * It travels with every page, so whoever wants it as a button passes the class.
 */
export function DiscordLink({
  children = "Entrar no Discord",
  className = "",
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <a
      href={DISCORD_INVITE}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-11 items-center gap-2 [&_svg]:size-4 [&_svg]:shrink-0 ${className}`}
    >
      <MessageCircle aria-hidden="true" />
      {children}
      <ArrowUpRight aria-hidden="true" />
    </a>
  );
}
