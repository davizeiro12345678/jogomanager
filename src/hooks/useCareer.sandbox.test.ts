import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";

import type { CareerState } from "@/game/types";

type Session = { user: { id: string } } | null;
const page = vi.hoisted(() => ({
  account: null as string | null,
  configured: true,
  database: new Map<string, unknown>(),
  cache: new Map<string, unknown>(),
  query: null as null | ((input: { signal: AbortSignal }) => Promise<unknown>),
  queryKey: "",
  mutation: null as Promise<unknown> | null,
  server: vi.fn(),
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useEffect: () => undefined,
}));
vi.mock("idb-keyval", () => ({
  get: async (key: string) => page.database.get(key),
  getMany: async (keys: string[]) => keys.map((key) => page.database.get(key)),
  set: async (key: string, value: unknown) => void page.database.set(key, value),
  setMany: async (entries: [string, unknown][]) => {
    for (const [key, value] of entries) page.database.set(key, value);
  },
  update: async (key: string, change: (value: unknown) => unknown) =>
    void page.database.set(key, change(page.database.get(key))),
  del: async (key: string) => void page.database.delete(key),
  delMany: async (keys: string[]) => keys.forEach((key) => page.database.delete(key)),
}));
vi.mock("@/hooks/useAuthUserId", () => ({ useAuthUserId: () => page.account }));
vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-start")>()),
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("@/lib/career.functions", () => ({
  loadCareer: (...args: unknown[]) => page.server("load", ...args),
  saveCareer: (...args: unknown[]) => page.server("save", ...args),
  createCareer: (...args: unknown[]) => page.server("create", ...args),
  deleteCareer: (...args: unknown[]) => page.server("delete", ...args),
}));
vi.mock("@/integrations/supabase/client", () => {
  const client = {
    auth: {
      // Supabase tells every new listener who is signed in right away.
      onAuthStateChange: (listen: (event: string, session: Session) => void) => {
        listen("INITIAL_SESSION", page.account ? { user: { id: page.account } } : null);
        return { data: { subscription: { unsubscribe: () => undefined } } };
      },
    },
  };
  return { getConfiguredSupabaseClient: () => (page.configured ? client : null), supabase: client };
});
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    getQueryData: (key: unknown) => page.cache.get(JSON.stringify(key)),
    setQueryData: (key: unknown, value: unknown) => {
      const at = JSON.stringify(key);
      page.cache.set(at, typeof value === "function" ? value(page.cache.get(at)) : value);
    },
    cancelQueries: async () => undefined,
    invalidateQueries: async () => undefined,
  }),
  useQuery: (options: { queryKey: unknown; queryFn: typeof page.query }) => {
    page.query = options.queryFn;
    page.queryKey = JSON.stringify(options.queryKey);
    return {
      data: page.cache.get(page.queryKey),
      isPending: false,
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    };
  },
  useMutation: (options: { mutationFn: (input: unknown) => Promise<unknown> }) => ({
    isPending: false,
    mutateAsync: (input: unknown) => (page.mutation = options.mutationFn(input)),
  }),
}));

const storage = () => {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
};
let device = storage();
let tab = storage();

/** A page load: no module, club or query of the page before stays in memory. */
async function reload(slot: "normal" | "sandbox") {
  if (slot === "sandbox") tab.setItem("manager3d.career.slot", "sandbox");
  else tab.removeItem("manager3d.career.slot");
  page.cache.clear();
  vi.resetModules();
  const [{ useCareer }, { initCareer }, { settled }] = await Promise.all([
    import("./useCareer"),
    import("@/game/career"),
    Promise.resolve({ settled: () => new Promise((done) => setTimeout(done, 0)) }),
  ]);
  const draw = () => {
    let shown!: ReturnType<typeof useCareer>;
    renderToString(
      createElement(function Page() {
        shown = useCareer();
        return null;
      }),
    );
    return shown;
  };
  const open = async () => {
    draw();
    page.cache.set(page.queryKey, await page.query!({ signal: new AbortController().signal }));
    return draw();
  };
  const change = async (next: CareerState) => {
    const accepted = draw().update(next);
    await page.mutation;
    await settled();
    return accepted;
  };
  return { draw, open, change, initCareer };
}

/** Everything the device holds, but what belongs to free play. */
const normalData = () =>
  JSON.stringify(
    [...device.values, ...page.database].filter(([key]) => !/sandbox/.test(String(key))).sort(),
  );

beforeEach(() => {
  device = storage();
  tab = storage();
  page.account = null;
  page.configured = true;
  page.database.clear();
  page.mutation = null;
  page.server.mockReset().mockResolvedValue(null);
  vi.stubGlobal("window", {
    localStorage: device,
    sessionStorage: tab,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => true,
  });
  vi.stubGlobal("localStorage", device);
  vi.stubGlobal("sessionStorage", tab);
  vi.stubGlobal("navigator", {
    onLine: true,
    locks: { request: async (_: string, __: unknown, run: () => unknown) => run() },
  });
});

describe.each([
  ["a visitor", null],
  ["an account", "7b0c6d5e-1111-4222-8333-444455556666"],
])("free play of %s", (_, account) => {
  it("is created, changed, opened again and deleted without touching the normal career", async () => {
    // A visitor's normal career, which is also what an account finds on this device.
    const normal = await reload("normal");
    await normal.open();
    expect(await normal.draw().create(normal.initCareer("bra", "fla", "Ana"))).toBe(true);
    const before = normalData();
    expect(before).toContain("Ana");

    page.account = account;
    let free = await reload("sandbox");
    expect((await free.open()).status).toBe("empty");
    expect(await free.draw().create(free.initCareer("bra", "fla", "Ana"))).toBe(true);
    const created = free.draw().career!;
    expect(created.sandbox).toEqual({ v: 1, rival: 0, safe: true });

    const richer = { ...created, finances: { ...created.finances, budget: 9000 } };
    expect(await free.change(richer)).toBe(true);
    expect(normalData()).toBe(before);

    free = await reload("sandbox");
    const opened = await free.open();
    expect(opened.career?.finances.budget).toBe(9000);
    expect(opened.career?.sandbox).toBeTruthy();
    expect(opened.signedIn).toBe(account !== null);
    expect(normalData()).toBe(before);

    expect(await opened.reset()).toEqual({ ok: true });
    expect(normalData()).toBe(before);
    expect((await (await reload("sandbox")).open()).career).toBeNull();
    expect(page.server).not.toHaveBeenCalled();

    page.account = null;
    const back = await (await reload("normal")).open();
    expect(back.career?.managerName).toBe("Ana");
    expect(back.career).not.toHaveProperty("sandbox");
  });
});

it("keeps free play open where the game has no account service", async () => {
  page.configured = false;
  const free = await reload("sandbox");
  await free.open();
  await free.draw().create(free.initCareer("bra", "fla", "Bia"));
  const career = free.draw().career!;
  expect(await free.change({ ...career, managerName: "Bia Livre" })).toBe(true);
  expect((await (await reload("sandbox")).open()).career?.managerName).toBe("Bia Livre");
});

it("never keeps a free-play save as the normal career", async () => {
  const normal = await reload("normal");
  await normal.open();
  const career = normal.initCareer("bra", "fla", "Ana");
  const free = { ...career, sandbox: { v: 1, rival: 0, safe: true } } as CareerState;
  expect(await normal.draw().create(free)).toBe(false);
  expect(await normal.draw().create(career)).toBe(true);
  expect(normal.draw().update(free)).toBe(false);
  expect(normal.draw().career).not.toHaveProperty("sandbox");
});

it("marks a normal save opened in free play, for good", async () => {
  const free = await reload("sandbox");
  await free.open();
  await free.draw().create(free.initCareer("bra", "fla", "Ana"));
  const { sandbox: _, ...unmarked } = free.draw().career!;
  await free.change({ ...unmarked, managerName: "Do arquivo" } as CareerState);
  expect(free.draw().career).toMatchObject({ managerName: "Do arquivo", sandbox: { v: 1 } });
});

it("never takes a save whose league did not arrive for a missing career", async () => {
  const first = await reload("normal");
  await first.open();
  expect(await first.draw().create(first.initCareer("bra", "fla", "Ana"))).toBe(true);
  const before = normalData();
  const { open } = await reload("normal");
  vi.doMock("@/lib/save-leagues", () => ({
    bringSaveLeagues: () => Promise.reject(new Error("sem internet")),
  }));
  try {
    // The error reaches the page, which offers to try again; nothing is answered as empty.
    await expect(open()).rejects.toThrow("sem internet");
    expect(normalData()).toBe(before);
  } finally {
    vi.doUnmock("@/lib/save-leagues");
  }
});
