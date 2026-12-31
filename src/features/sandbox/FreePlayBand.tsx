import { Link } from "@tanstack/react-router";
import { FlaskConical } from "lucide-react";

import { useCareer } from "@/hooks/useCareer";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { openSlot } from "@/lib/career-slot";
import { bandMessages } from "./band-messages";

/** On top of every career screen of free play: what this is, and the way out. */
export default function FreePlayBand() {
  const { lang } = useT();
  const text = bandMessages(lang);
  const { settling } = useCareer();
  // Leaving reloads the page: a change that is being kept arrives first.
  const writing = settling !== null;
  const action = "inline-flex min-h-11 items-center font-semibold text-foreground";
  return (
    <div role="note" lang={featureMessageLanguage(lang)} dir="ltr" className="career-save-note">
      <span className="flex min-w-0 items-center gap-2 py-2">
        <FlaskConical size={16} aria-hidden="true" className="shrink-0 text-primary" />
        <span>
          <strong className="text-foreground">{text.badge}.</strong> {text.hint}
        </span>
      </span>
      <span className="flex flex-wrap gap-x-4">
        <Link to="/sandbox" className={action}>
          {text.controls}
        </Link>
        <button
          type="button"
          className={`${action} cursor-pointer aria-disabled:opacity-50`}
          aria-disabled={writing || undefined}
          onClick={() => {
            if (!writing) openSlot("normal", "/dashboard");
          }}
        >
          {text.leave}
        </button>
      </span>
    </div>
  );
}
