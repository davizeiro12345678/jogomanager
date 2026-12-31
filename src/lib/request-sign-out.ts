/**
 * Signs out on demand. The logout code is downloaded only when asked for, so a
 * lost connection can fail before it runs; callers always get an error to show
 * instead of a button that silently does nothing.
 */
export async function requestSignOut(): Promise<{ error: Error | null }> {
  try {
    const { signOutAndCleanDevice } = await import("@/lib/logout");
    const { error } = await signOutAndCleanDevice();
    return { error };
  } catch {
    return {
      error: new Error("Não foi possível sair agora. Verifique a conexão e tente novamente."),
    };
  }
}
