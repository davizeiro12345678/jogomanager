import { LoaderCircle } from "lucide-react";

import { useT } from "@/i18n/context";
import { skippingMessages } from "@/i18n/skipping-messages";

/** The rest of a skipped match takes seconds to play, and the pitch stands still
 * meanwhile. Without a word it looks like the game has stopped working. */
export function SkippingNote({ skipping }: { skipping: boolean }) {
  const words = skippingMessages(useT().lang);
  return (
    <div role="status">
      {skipping ? (
        <p className="match-skipping">
          <LoaderCircle
            size={18}
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
          />
          {words.rest}
        </p>
      ) : null}
    </div>
  );
}
