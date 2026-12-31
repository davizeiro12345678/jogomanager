import { lazyRouteComponent } from "@tanstack/react-router";
import { Suspense, type ComponentProps } from "react";

import { usePageMessages } from "@/i18n/page-messages";
import editorPage from "@/i18n/pages/editor";
import { EditorPartSkeleton } from "./EditorPartSkeleton";

// Asked for as soon as the page is known, so it arrives beside the page and the
// title does not wait for the tabs.
// The router's own wrapper reloads the page once when a download is lost.
const Parts = lazyRouteComponent(() => import("./EditorParts"), "EditorParts");
void Parts.preload?.();

/** The tabs of the editor, after the heading of the page that offers them. */
export function EditorTools(props: ComponentProps<typeof Parts>) {
  const { loading } = usePageMessages(editorPage);
  return (
    <Suspense fallback={<EditorPartSkeleton label={loading} />}>
      <Parts {...props} />
    </Suspense>
  );
}
