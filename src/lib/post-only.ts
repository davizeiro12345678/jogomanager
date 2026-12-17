// An unhandled GET can fall through to the game's HTML shell with status 200.
export function rejectNonPost(): Response {
  return new Response(null, {
    status: 405,
    headers: { Allow: "POST", "Cache-Control": "no-store" },
  });
}
