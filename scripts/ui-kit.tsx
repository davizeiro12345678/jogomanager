import { createRoot } from "react-dom/client";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { AccessibilityProvider } from "../src/components/accessibility/AccessibilityProvider";
import { I18nProvider } from "../src/i18n/provider";
import { UiKitPage } from "./UiKitPage";
import "../src/styles.css";
import "../src/components/game/career-interface.css";
import "../src/components/game/career-file.css";

/*
 * Development page: the shared components in every state, on the same surface
 * and stylesheets the career uses. Not a route, not part of the published site.
 *
 *   npx vite --config scripts/graphics-vite.config.ts   then open /ui-kit.html
 */

// The translation provider observes the active route: a memory router supplies
// it without loading the application's own routes, account or save.
const root = createRootRoute({
  component: () => (
    <I18nProvider>
      <AccessibilityProvider>
        <UiKitPage />
      </AccessibilityProvider>
    </I18nProvider>
  ),
});
const router = createRouter({
  routeTree: root,
  history: createMemoryHistory({ initialEntries: ["/"] }),
});

createRoot(document.getElementById("root")!).render(<RouterProvider router={router as never} />);
