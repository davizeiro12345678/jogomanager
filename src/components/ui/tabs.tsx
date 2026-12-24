import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";

import { cn } from "@/lib/utils";

const Tabs = TabsPrimitive.Root;

/**
 * The mark of the open tab starts on top of the tab that was open before and
 * travels to its place, so the eye follows which one replaced which, and the
 * panel it opens fades in. Only the starting point is measured here; times and
 * movement are in the stylesheet. Nothing moves before the first switch.
 */
function startFromPreviousTab(changes: MutationRecord[]) {
  const tabs = changes.map(({ target }) => target as HTMLElement);
  const open = tabs.find((tab) => tab.dataset["state"] === "active");
  const last = tabs.find((tab) => tab.dataset["state"] === "inactive");
  if (!open || !last) return;
  // Some screens keep one panel and only change what is in it: the other name of
  // the same entrance plays it again without mounting the panel anew.
  const panel = document.getElementById(open.getAttribute("aria-controls") ?? "");
  if (panel) panel.dataset["turn"] = panel.dataset["turn"] === "a" ? "b" : "a";
  const to = open.getBoundingClientRect();
  const from = last.getBoundingClientRect();
  if (!to.width || !from.width) return;
  open.style.setProperty("--tab-x", `${from.x - to.x}px`);
  open.style.setProperty("--tab-y", `${from.y - to.y}px`);
  open.style.setProperty("--tab-scale", `${from.width / to.width} ${from.height / to.height}`);
}

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => {
  const list = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(ref, () => list.current!, []);
  React.useEffect(() => {
    const observer = new MutationObserver(startFromPreviousTab);
    observer.observe(list.current!, { subtree: true, attributeFilter: ["data-state"] });
    return () => observer.disconnect();
  }, []);
  return (
    <TabsPrimitive.List
      ref={list}
      className={cn(
        "isolate inline-flex min-h-12 max-w-full items-center justify-start gap-1 overflow-x-auto rounded-xl border border-border bg-muted/40 p-1 text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
});
TabsList.displayName = TabsPrimitive.List.displayName;

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "relative inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium ring-offset-background cursor-pointer hover:text-foreground active:transform-none data-[state=inactive]:active:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed data-[state=active]:tab-mark data-[state=active]:text-primary-foreground",
      className,
    )}
    {...props}
  />
));
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-2 data-[state=active]:data-[turn=a]:animate-panel data-[state=active]:data-[turn=b]:animate-panel-again ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      className,
    )}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

export { Tabs, TabsList, TabsTrigger, TabsContent };
