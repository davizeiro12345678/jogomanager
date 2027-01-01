import { Link } from "@tanstack/react-router";
import { Cloud } from "lucide-react";
import { useId } from "react";

import { buttonVariants } from "@/components/ui/button-variants";
import { useSignedIn } from "@/hooks/useCareer";
import { cloudPromptMessages } from "@/i18n/cloud-prompt-messages";
import { useT } from "@/i18n/context";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { isSandboxSlot } from "@/lib/career-slot";
import { cn } from "@/lib/utils";

/** For a guest, whose career lives only on this device. */
export function GuestCloudPrompt({ next, compact = false }: { next: string; compact?: boolean }) {
  const signedIn = useSignedIn();
  const { lang } = useT();
  const words = cloudPromptMessages(lang);
  const id = useId();
  if (signedIn !== false || isSandboxSlot()) return null;

  return (
    <aside
      aria-labelledby={id}
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      className={cn(
        "flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/8 sm:flex-row sm:items-center",
        compact ? "p-3" : "p-4",
      )}
    >
      <Cloud size={24} aria-hidden="true" className="shrink-0 text-primary" />
      <div className="min-w-0 flex-1 text-sm">
        <p id={id} className="font-semibold">
          {words.title}
        </p>
        <p className="text-muted-foreground">{words.text}</p>
      </div>
      <Link to="/auth" search={{ next }} className={cn(buttonVariants(), "shrink-0")}>
        {words.go}
      </Link>
    </aside>
  );
}
