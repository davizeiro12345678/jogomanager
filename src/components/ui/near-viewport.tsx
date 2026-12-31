import { useEffect, useRef, useState, type ComponentType } from "react";

import { panelMessages } from "@/i18n/panel-messages";
import { useT } from "@/i18n/provider";
import { cn } from "@/lib/utils";

/** Holds the space of something heavy, and downloads and renders it only when
 * the reader gets close. A failed download stays inside this space: `lazy`
 * would hand it to the router, which replaces the whole page. */
export function NearViewport<Props extends object>({
  className,
  load,
  props,
}: {
  /** Set a `min-h-*` here so nothing below moves when the content arrives. */
  className?: string;
  /** Keep one function per module, outside the component. */
  load: () => Promise<{ default: ComponentType<Props> }>;
  props: Props;
}) {
  const text = panelMessages(useT().lang);
  const slot = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [failed, setFailed] = useState(false);
  const [Content, setContent] = useState<ComponentType<Props> | null>(null);
  useEffect(() => {
    const element = slot.current;
    if (!element || near) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true);
      },
      { rootMargin: "500px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [near]);
  useEffect(() => {
    if (!near || Content || failed) return undefined;
    let mounted = true;
    load().then(
      (module) => {
        if (mounted) setContent(() => module.default);
      },
      () => {
        if (mounted) setFailed(true);
      },
    );
    return () => {
      mounted = false;
    };
  }, [near, Content, failed, load]);
  return (
    <div ref={slot} className={cn("grid content-start gap-4", className)}>
      {Content && <Content {...props} />}
      {failed && (
        <div role="status" className="surface-card grid gap-3 rounded-2xl p-5 text-sm">
          <p>{text.loadFailed}</p>
          <button
            type="button"
            className="career-secondary-button justify-self-start"
            onClick={() => setFailed(false)}
          >
            {text.retry}
          </button>
        </div>
      )}
    </div>
  );
}
