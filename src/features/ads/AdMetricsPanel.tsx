import { useMemo } from "react";

import { adMessages, type AdText } from "@/i18n/ad-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { getAdMetrics } from "./ad-manager";

const COUNTED = { impression: "seen", click: "opened", dismiss: "closed" } as const;

/** What the suggestions recorded on this device, by the names the player saw. */
export function AdMetricsPanel() {
  const { lang } = useT();
  const text = adMessages(lang);
  const rows = useMemo(() => {
    const grouped = new Map<string, { seen: number; opened: number; closed: number }>();
    for (const { campaignId, type } of getAdMetrics()) {
      if (type === "conversion") continue;
      // The store records its own products under "store-…".
      const name = text[`${campaignId}_title` as keyof AdText] ?? text.store;
      const row = grouped.get(name) ?? { seen: 0, opened: 0, closed: 0 };
      row[COUNTED[type]]++;
      grouped.set(name, row);
    }
    return [...grouped];
  }, [text]);

  return (
    <section
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      className="rounded-xl border border-border bg-card p-4"
    >
      <h2 className="font-sans text-base font-semibold tracking-normal">{text.seenTitle}</h2>
      {rows.length ? (
        <ul className="mt-2 text-sm">
          {rows.map(([name, counts]) => (
            <li key={name} className="border-t border-border py-3">
              {name}
              <span className="block tabular-nums text-muted-foreground">
                {fillMessage(text.seenCounts, counts)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{text.seenEmpty}</p>
      )}
    </section>
  );
}
