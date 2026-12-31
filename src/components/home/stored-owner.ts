/**
 * The account this browser is signed in to, as the session Supabase left in it
 * says. The client itself is too heavy for the first page. It only chooses which
 * saved career is shown: it proves nothing and opens nothing.
 */
export function storedOwner(storage: Pick<Storage, "getItem">): string | null {
  try {
    const [project] = new URL(import.meta.env.VITE_SUPABASE_URL).hostname.split(".");
    const id = JSON.parse(storage.getItem(`sb-${project}-auth-token`)!)?.user?.id;
    return typeof id === "string" && id ? id : null;
  } catch {
    return null;
  }
}

/** Where the career of that account, or of the guest, is mirrored on this device. */
export function hasStoredCareer(storage: Pick<Storage, "getItem">, owner: string | null) {
  const keys = owner ? [`v2.account-${encodeURIComponent(owner)}`] : ["v2.guest", "v1"];
  return keys.some((key) => storage.getItem(`manager3d.career.${key}`) !== null);
}
