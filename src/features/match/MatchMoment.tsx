import { useCommentary } from "@/hooks/useSavedText";
import { useT } from "@/i18n/context";
import { quickMatchEventCopy } from "@/i18n/quick-match-events";
import { eventIcon } from "./event-icon";
import type { Snap } from "./types";

/**
 * One thing that happened, told in the language of the reader. Where the
 * commentary has no translation, it says what kind of moment it was and whose.
 */
export function MatchMoment({
  event,
  className,
}: {
  event: Snap["events"][number];
  className: string;
}) {
  const { lang } = useT();
  const copy = quickMatchEventCopy(lang, event.type);
  const sentence = useCommentary()(event.text);
  return (
    <p className={className}>
      <span className="w-8 shrink-0 tabular-nums text-white/60">{event.minute}'</span>
      <span aria-hidden="true" className="shrink-0">
        {eventIcon(event.type)}
      </span>
      {sentence ? (
        <span>{sentence}</span>
      ) : (
        <span>
          <bdi lang={copy.lang}>{copy.label}</bdi>
          {event.team ? <bdi> · {event.team}</bdi> : null}
        </span>
      )}
    </p>
  );
}
