export type SupabaseRuntimeEnvironment = Record<string, string | undefined>;

const bindingNames = [
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;

export function selectSupabaseRuntimeEnvironment(
  fallback: SupabaseRuntimeEnvironment,
  bindings?: Record<string, unknown>,
): SupabaseRuntimeEnvironment {
  if (!bindings) return fallback;

  const read = (name: (typeof bindingNames)[number]) => {
    const value = bindings[name];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  };
  if (!bindingNames.some(read)) return fallback;

  const url = read("SUPABASE_URL");
  const selected = { ...fallback };
  // A configured runtime can inherit individual keys only when both sources name the same project.
  if (!url || url !== fallback["SUPABASE_URL"]) {
    for (const name of bindingNames) delete selected[name];
  }
  if (url) {
    for (const name of bindingNames) {
      const value = read(name);
      if (value) selected[name] = value;
    }
  }
  return selected;
}
