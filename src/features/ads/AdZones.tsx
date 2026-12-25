import { Link } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";

import { Button } from "@/components/ui/button";
import { adMessages } from "@/i18n/ad-messages";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { recordAdMetric, selectAd, type AdContext, type AdPlacement } from "./ad-manager";

/** One suggestion: what it is, why, and one way there. It always says who is suggesting. */
export function NativeSponsoredCard({
  context,
  placement = "native",
  compact = false,
  className,
}: {
  context: AdContext;
  placement?: Extract<AdPlacement, "native" | "feed" | "sidebar">;
  compact?: boolean;
  className?: string;
}) {
  const { lang } = useT();
  const text = adMessages(lang);
  const ad = useMemo(() => selectAd(context, placement), [context, placement]);
  useEffect(() => {
    if (ad) recordAdMetric(ad.id, placement, "impression");
  }, [ad, placement]);
  if (!ad) return null;
  return (
    <aside
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      aria-label={text[ad.kind]}
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4",
        className,
      )}
    >
      <div className="min-w-0 flex-1 basis-56">
        <h3 className="font-sans text-base font-semibold tracking-normal">
          {text[`${ad.id}_title`]}
        </h3>
        {compact ? null : <p className="mt-1 text-sm">{text[`${ad.id}_body`]}</p>}
        <p className="mt-1 text-sm text-muted-foreground">{text[ad.kind]}</p>
      </div>
      <Button asChild variant="outline">
        <Link to={ad.href} onClick={() => recordAdMetric(ad.id, placement, "click")}>
          {text[`${ad.id}_cta`]}
        </Link>
      </Button>
    </aside>
  );
}

export function SidebarAd({ context }: { context: AdContext }) {
  return <NativeSponsoredCard context={context} placement="sidebar" />;
}
