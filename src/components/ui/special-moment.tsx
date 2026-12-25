import { ArrowUp, CircleCheck, Goal, Handshake, Trophy, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useT } from "@/i18n/provider";
import { fillMessage } from "@/i18n/feature-messages";
import { momentMessages } from "@/i18n/moment-messages";
import { isStill, motionTime } from "./motion-time";
import "./special-moment.css";
import type { Moment, MomentKind } from "./special-moment-rules";

const ICONS: Record<MomentKind, LucideIcon> = {
  goal: Goal,
  win: CircleCheck,
  signing: Handshake,
  promotion: ArrowUp,
  title: Trophy,
};

/** Milliseconds for a new live region to be noticed before it speaks. */
const SETTLED = 150;

/**
 * One card for the rare big moments: a goal, a win, a signing, a promotion, a
 * title. It is over in `--motion-moment` or at the first touch, click or key,
 * and it never takes a press away from the page behind it. With less motion it
 * stands still for the same time. What it says is also announced, and stays
 * written in the page it came from.
 */
export function SpecialMoment({ moment, onDone }: { moment: Moment | null; onDone: () => void }) {
  const { lang } = useT();
  const card = useRef<HTMLDivElement>(null);
  const [told, setTold] = useState<Moment | null>(null);

  // A screen reader only reads what changes in a region it already knows.
  useEffect(() => {
    if (!moment) return undefined;
    const timer = setTimeout(() => setTold(moment), SETTLED);
    return () => clearTimeout(timer);
  }, [moment]);

  useEffect(() => {
    if (!moment) return undefined;
    let timer = setTimeout(onDone, motionTime("moment"));
    const skip = (event: Event) => {
      if (event instanceof KeyboardEvent && event.repeat) return;
      if (event instanceof PointerEvent && card.current?.contains(event.target as Node)) {
        // The card closes on the click that follows, and holds its place until
        // then: gone any sooner, a finger's click would land on the button behind
        // it. An open window must not take this for a press outside either.
        event.stopPropagation();
        clearTimeout(timer);
        timer = setTimeout(onDone, motionTime("moment"));
        return;
      }
      onDone();
    };
    window.addEventListener("pointerdown", skip, true);
    window.addEventListener("keydown", skip, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", skip, true);
      window.removeEventListener("keydown", skip, true);
    };
  }, [moment, onDone]);

  const text = momentMessages(lang);
  const said = ({ kind, values }: Moment) => {
    const detail = kind === "title" && values["league"] ? "titleRiseDetail" : `${kind}Detail`;
    return [text[kind], fillMessage(text[detail as keyof typeof text], values)] as const;
  };
  const Icon = moment && ICONS[moment.kind];
  return (
    <>
      <p role="status" className="sr-only">
        {told ? said(told).join(" ") : null}
      </p>
      {moment && Icon
        ? createPortal(
            <div
              key={moment.id}
              ref={card}
              aria-hidden="true"
              data-kind={moment.kind}
              data-still={isStill() || undefined}
              className="special-moment"
              onClick={onDone}
            >
              <Icon className="special-moment-icon" />
              <strong dir="auto">{said(moment)[0]}</strong>
              <span className="special-moment-line" />
              <span dir="auto">{said(moment)[1]}</span>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
