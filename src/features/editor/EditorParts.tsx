import { lazy, Suspense, useState, type ComponentType } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { editorPageMessages } from "@/i18n/custom-data-page-messages";
import { useT } from "@/i18n/provider";
import { readCustom } from "@/lib/custom-data-storage";
import type { EditorTabProps } from "./shared";

/**
 * A part comes with the clubs as the open career has them. Both arrive after the
 * page: the catalogue is far heavier than the editor itself.
 */
const panel = (load: () => Promise<{ default: ComponentType<EditorTabProps> }>) =>
  lazy(async () => {
    const world = import("@/lib/world").then((module) => module.default());
    // The game reports a broken world by itself; the editor can still fix it.
    const [part] = await Promise.all([load(), world.catch(() => undefined)]);
    return part;
  });
const PANELS = {
  players: panel(() => import("./roster")),
  clubs: panel(() => import("./clubs")),
  competitions: panel(() => import("./competitions")),
  files: panel(() => import("./import-export")),
};
type Part = keyof typeof PANELS;

/** The parts of the editor a page offers, all of them reading the same data. */
export function EditorParts({ parts }: { parts: readonly [Part, ...Part[]] }) {
  const text = editorPageMessages(useT().lang);
  const [part, setPart] = useState<Part>(parts[0]);
  const [data, setData] = useState(readCustom);
  const Panel = PANELS[part];
  return (
    // Same look as ScreenTabs, without the rest of the career's screen kit.
    <Tabs className="screen-tabs" value={part} onValueChange={(value) => setPart(value as Part)}>
      <TabsList aria-label={text.parts} className="screen-tabs-list">
        {parts.map((value) => (
          <TabsTrigger key={value} value={value}>
            {text[`part_${value}`]}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={part} className="screen-tab-panel mt-4">
        <Suspense
          fallback={
            <div
              role="status"
              aria-label={text.loading}
              className="min-h-40 animate-pulse rounded-xl border border-border bg-card"
            />
          }
        >
          <Panel data={data} onChange={() => setData(readCustom())} />
        </Suspense>
      </TabsContent>
    </Tabs>
  );
}
