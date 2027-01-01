/**
 * Imported leagues that are no longer offered. One is loaded only on the device whose career
 * plays in it, so the pickers leave it out while that season goes on as before.
 */
const retired = new Set<string>();
export const retireLeague = (id: string) => void retired.add(id);
export const isRetiredLeague = (id: string) => retired.has(id);
