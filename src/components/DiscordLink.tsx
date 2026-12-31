import { ArrowUpRight, MessageCircle } from "lucide-react";
import type { ReactNode } from "react";

import { DISCORD_INVITE } from "@/content/community";
import { useT } from "@/i18n/context";
import { publicPartMessages } from "@/i18n/public-part-messages";

/**
 * The shared link must not pull the full community section into public startup.
 * It travels with every page, so whoever wants it as a button passes the class.
 */
export function DiscordLink({
  children,
  className = "",
}: {
  children?: ReactNode;
  className?: string;
}) {
  const { lang } = useT();
  return (
    <a
      href={DISCORD_INVITE}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-11 items-center gap-2 [&_svg]:size-4 [&_svg]:shrink-0 ${className}`}
    >
      <MessageCircle aria-hidden="true" />
      {children ?? publicPartMessages(lang).joinDiscord}
      <ArrowUpRight aria-hidden="true" />
    </a>
  );
}
