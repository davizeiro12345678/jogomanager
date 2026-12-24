import { ArrowUpRight, MessageCircle } from "lucide-react";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button-variants";
import { DISCORD_INVITE } from "@/content/community";

/** The shared link must not pull the full community section into public startup. */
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
      className={`${buttonVariants({ variant: "outline" })} ${className}`}
    >
      <MessageCircle aria-hidden="true" />
      {children}
      <ArrowUpRight aria-hidden="true" />
    </a>
  );
}
