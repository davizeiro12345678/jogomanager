import { CloudCheck, CloudUpload, RefreshCw, WifiOff } from "lucide-react";

import type { SyncState } from "@/hooks/useCareer";
import { useOnline } from "@/hooks/useOnline";
import { featureMessageLanguage, featureMessages } from "@/i18n/feature-messages";
import { offlineMessages } from "@/i18n/offline-messages";
import { useT } from "@/i18n/provider";
import { cn } from "@/lib/utils";

const LOOK = {
  local: { icon: CloudUpload, tone: "text-muted-foreground" },
  pending: { icon: CloudUpload, tone: "text-muted-foreground" },
  syncing: { icon: RefreshCw, tone: "text-info" },
  synced: { icon: CloudCheck, tone: "text-success" },
  offline: { icon: WifiOff, tone: "text-warning" },
} as const satisfies Record<SyncState, unknown>;

/** Selo discreto com o estado do salvamento. */
export function SyncBadge({ sync, className }: { sync: SyncState; className?: string }) {
  const { lang } = useT();
  const online = useOnline();
  const state: SyncState = online ? sync : "offline";
  const label = featureMessages(lang, offlineMessages)[state];
  const { icon: Icon, tone } = LOOK[state];

  return (
    <span
      title={label}
      lang={featureMessageLanguage(lang)}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-current/30 px-3 py-1 text-xs font-medium",
        tone,
        className,
      )}
    >
      <Icon aria-hidden="true" className={cn("size-4", state === "syncing" && "animate-spin")} />
      <span className="sr-only sm:not-sr-only">{label}</span>
    </span>
  );
}

/** Faixa mostrada apenas quando a conexão cai. */
export function OfflineBar() {
  const { lang } = useT();
  const online = useOnline();
  if (online) return null;
  return (
    <div
      role="status"
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-warning bg-card px-4 py-2 text-sm font-medium"
    >
      <WifiOff aria-hidden="true" className="size-4 shrink-0 text-warning" />
      {featureMessages(lang, offlineMessages).notice}
    </div>
  );
}
