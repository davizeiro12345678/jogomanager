import { createElement, lazy, type ComponentType, type ReactNode } from "react";

/**
 * Route-level lazy component built on React.lazy.
 *
 * TanStack's lazyRouteComponent calls `use()` only until the module resolves,
 * which React reports as a conditional-use error on every first visit. React.lazy
 * suspends the same way without that warning. A stale chunk after a deploy still
 * triggers one guarded reload, matching the previous behaviour.
 */
const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

export function lazyPage<TModule extends Record<string, unknown>, TKey extends keyof TModule>(
  importer: () => Promise<TModule>,
  exportName: TKey,
): ((props: object) => ReactNode) & { preload: () => Promise<void> } {
  let pending: Promise<{ default: ComponentType<object> }> | undefined;
  const load = () => {
    pending ??= importer().then(
      (mod) => ({ default: mod[exportName] as ComponentType<object> }),
      (error: unknown) => {
        pending = undefined;
        const message = error instanceof Error ? error.message : String(error);
        if (CHUNK_ERROR.test(message) && typeof sessionStorage !== "undefined") {
          const key = `lazy_page_reload:${message}`;
          if (!sessionStorage.getItem(key)) {
            sessionStorage.setItem(key, "1");
            window.location.reload();
            return new Promise<never>(() => {});
          }
        }
        throw error;
      },
    );
    return pending;
  };
  const Component = lazy(load);
  // Route and error components receive router-defined props; forward them unchanged.
  const Page = (props: object) => createElement(Component, props);
  return Object.assign(Page, { preload: () => load().then(() => undefined) });
}
