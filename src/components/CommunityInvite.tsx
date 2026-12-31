import { buttonVariants } from "@/components/ui/button-variants";
import { usePageMessages } from "@/i18n/page-messages";
import { communityMessages } from "@/i18n/pages/community";
import { DiscordLink } from "./DiscordLink";

export { DiscordLink } from "./DiscordLink";

export function CommunityInvite({ compact = false }: { compact?: boolean }) {
  const words = usePageMessages(communityMessages);
  return (
    <section aria-label={words.label} className="grid gap-4 border-t border-border pt-8 text-base">
      <h2 className="font-display text-2xl leading-tight">{words.title}</h2>
      <p>{words.text}</p>
      {compact ? null : (
        <div className="grid gap-6 md:grid-cols-3">
          {words.topics.map((topic) => (
            <div key={topic.title}>
              <h3 className="font-display text-lg">{topic.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{topic.text}</p>
            </div>
          ))}
        </div>
      )}
      <DiscordLink
        className={buttonVariants({ variant: "outline", className: "justify-self-start" })}
      >
        {words.join}
      </DiscordLink>
      <p className="text-sm text-muted-foreground">{words.note}</p>
    </section>
  );
}
