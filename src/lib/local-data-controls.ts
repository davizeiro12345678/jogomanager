/** Snapshot only application keys; auth sessions are never exported or cleared. */
function gameDataKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (key && !key.startsWith("sb-")) keys.push(key);
  }
  return keys;
}

/** Tudo que o jogo guarda neste navegador, para exportação em JSON. */
export function exportLocalData(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of gameDataKeys()) {
    const v = window.localStorage.getItem(k);
    try {
      out[k] = v ? JSON.parse(v) : v;
    } catch {
      out[k] = v;
    }
  }
  return out;
}

export function clearLocalData() {
  gameDataKeys().forEach((key) => window.localStorage.removeItem(key));
}

/**
 * Everything the game keeps on this device. The career, its older copies and
 * what waits to be sent live in the browser's database, not only in the text
 * storage. False when they could not be deleted.
 */
export async function deleteDeviceData(): Promise<boolean> {
  let emptied = false;
  try {
    const { wipeDatabase } = await import("./offline/wipe");
    emptied = await wipeDatabase();
  } catch {
    /* the module did not arrive: the rest is still deleted */
  }
  clearLocalData();
  return emptied;
}
