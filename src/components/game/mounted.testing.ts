/**
 * For tests without a browser: draws one component by hand, again and again,
 * with its states, refs and effects kept in the order it asks for them.
 *
 *   vi.mock("react", async (original) =>
 *     (await import("./mounted.testing")).mountedReact(await original()));
 */
export type Drawn = { type: unknown; props: Record<string, unknown> };
type Effect = { deps?: readonly unknown[] | undefined; stop?: (() => void) | void };

let slots: unknown[] = [];
let at = 0;
let effects: (() => void)[] = [];

function slot<T>(first: () => T): T {
  const own = at++;
  if (!(own in slots)) slots[own] = first();
  return slots[own] as T;
}
const changed = (before: Effect["deps"], now: Effect["deps"]) =>
  !before || !now || now.some((value, i) => !Object.is(value, before[i]));
function runEffect(run: () => void | (() => void), deps?: readonly unknown[]) {
  const effect = slot<Effect>(() => ({}));
  if (!changed(effect.deps, deps)) return;
  effect.deps = deps;
  effects.push(() => {
    effect.stop?.();
    effect.stop = run();
  });
}
function memo(make: () => unknown, deps: readonly unknown[]) {
  const kept = slot<{ deps?: readonly unknown[]; value?: unknown }>(() => ({}));
  if (changed(kept.deps, deps)) Object.assign(kept, { deps, value: make() });
  return kept.value;
}

export const mountedReact = (react: object) => ({
  ...react,
  useEffect: runEffect,
  useLayoutEffect: runEffect,
  useMemo: memo,
  useCallback: (call: unknown, deps: readonly unknown[]) => memo(() => call, deps),
  useRef: (current: unknown) => slot(() => ({ current })),
  useState: (first: unknown) => {
    const state = slot(() => ({ now: typeof first === "function" ? first() : first }));
    const set = (next: unknown) =>
      void (state.now = typeof next === "function" ? next(state.now) : next);
    return [state.now, set];
  },
  useId: () => "id",
  useDeferredValue: (value: unknown) => value,
  useSyncExternalStore: (_: unknown, inBrowser: () => unknown) => inBrowser(),
});

/** The elements the component itself writes; `commit` puts its refs in place before the effects. */
export function mount<Props>(
  component: unknown,
  props: Props,
  commit: (drawn: Drawn[]) => void = () => undefined,
) {
  const own: unknown[] = [];
  return function draw(): Drawn[] {
    slots = own;
    at = 0;
    effects = [];
    const drawn: Drawn[] = [];
    const visit = (node: unknown): void => {
      if (Array.isArray(node)) return node.forEach(visit);
      if (!node || typeof node !== "object" || !("props" in node)) return;
      drawn.push(node as Drawn);
      visit((node as Drawn).props["children"]);
    };
    visit((component as (props: Props) => unknown)(props));
    commit(drawn);
    for (const effect of effects) effect();
    return drawn;
  };
}

/** What a reader finds inside an element, without the components in it. */
export function textOf(node: unknown): string {
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (!node || typeof node !== "object" || !("props" in node)) return "";
  return textOf((node as Drawn).props["children"]);
}
export const press = (node: Drawn | undefined, ...args: unknown[]) =>
  (node!.props["onClick"] as (...args: unknown[]) => unknown)(...args);
/** Lets promises that are already settled go on. */
export const settled = () => new Promise((resolve) => setImmediate(resolve));
