<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

## Game architecture

- Keep national promotion/relegation tier links explicit in `src/game/pyramid-tiers.ts` (`pyramid.ts` re-exports them) and resolve all exchanges from one season snapshot; this preserves club counts, deterministic saves, and simultaneous moves across grouped divisions.
- Treat synced career JSON as a personal, untrusted save: only server-attested progress can grant durable achievements; multiplayer final scores must come from server replay, not client fields, to prevent fabricated wins.

- Keep season simulation sequential inside a dedicated Web Worker, not split across threads: each week depends on the preceding save; this preserves deterministic results without blocking rendering.
- Import premium sports records in bounded, resumable batches using stable source identifiers; cache immutable KTX2 and public sports images separately from private API responses.
- Limit KTX2 decoding workers from device capacity while reserving cores for rendering and the sequential match worker; saturating every core increases frame stalls.
- Reuse the existing R3F, Rapier, post-processing, BVH, GPU-detection, and motion stack before adding 3D packages; duplicate engines increase bundle size and runtime ownership conflicts.
- Send Slack notifications only from server code via `src/lib/slack.server.ts`, fire-and-forget; a Slack outage must never block purchases or matches.
- Preserve deterministic player identity while concentrating body mass in anatomical surfaces rather than uniformly scaling the whole rig; this keeps football silhouettes athletic across LODs.
- Validate new athlete rendering in an isolated career portrait before promoting it to match squads; this protects the 22-player frame budget.
- Career cloud saves are rejected when they carry less progress than the stored save of the same career, and attestation extends only through append-only, time-plausible continuations; this stops stale devices overwriting progress while keeping achievements server-decided.

## Critical performance requirements

- Performance budgets are mandatory release requirements of critical importance. A failed, missing, cancelled, or skipped required check is a release blocker. Do not turn assertions into warnings, remove scenarios, or disable rules to make a release pass. Mobile Lighthouse remains error-severity and pessimistic across all three runs on all five routes: performance score ≥0.97, TBT ≤200 ms, LCP ≤2,500 ms, CLS ≤0.1, accessibility ≥0.90. This candidate restores the stricter policy after the temporary 0.90/400 ms/2,700 ms relaxation on remote HEAD `a173a98`; previous runs under that relaxed policy do not certify this candidate. Any further change requires owner review and fresh evidence. The bundle comparator explicitly allows at most 2,048 bytes of growth per route-startup gzip/Brotli measurement and 400,000 bytes of aggregate JavaScript growth per representation; absolute `bundle:check` limits remain hard.
- Preserve the `Quality gates` workflow and its `Critical performance release gate`, including the real 200-match stress suite, same-runner MatchSim comparison, startup bundle checks, graphics contracts, and desktop/mobile Lighthouse assertions. Keep all routes, three measurements, pessimistic aggregation and blocking severity. Database replay and the other Quality jobs must also pass before production publication.
- Lint must pass with zero errors and zero warnings. Fix component/export boundaries instead of suppressing Fast Refresh diagnostics.
- Performance comparisons must use identical fixtures, seeds, runtime, dependencies, viewport and measurement protocol. Keep baseline and candidate evidence and check deterministic state as well as timing. Never describe skipped tests, software-rendered browser timings, or structural graphics tests as physical-device FPS certification.
- Production verification must compare the compile-time Git commit in `/api/health` with the exact approved release SHA, in addition to checking backend readiness and public access. Do not publish an obsolete revision after `main` has advanced.
- See `docs/critical-performance.md` for the limits and evidence required to assess a change.
- The recovered migration history belongs under `supabase/migration-archive/` and must never be replayed as a second baseline. Application-owned schema changes use forward migrations under `drizzle/migrations/`. Supabase Realtime authorization policies on the existing `realtime.messages` table are the platform-specific exception: version them as timestamped files under `supabase/migrations/`; do not create, alter, or drop Realtime tables, functions, triggers, or other schema objects.
- Wallet items are spent only through service-role database functions called from authenticated server functions, and their rates live in both those functions and `src/lib/wallet-rules.ts`; the database is the authority so clients cannot mint coins or items.

- Keep match physics refinements as pure, randomness-free functions in `src/game/match-physics-extras.ts`; MatchSim and the Rapier authority call them so seeds and server replays stay deterministic.
- Coin-priced career services are charged only by `spend_coins_on_service` (prices, weekly limits and per-request idempotency in the database), which consumes a stored shop item before coins; the client applies the effect to its own save only after the server approves.
- Implausible career saves are still stored but never attested; the server records risk signals and a 30-day risk score blocks attestation, so suspicious accounts lose rewards before any ban.
- Every post-processing stack runs `HdrSanitize` before bloom; one non-finite pixel spread by bloom flashes the whole frame white or black.

- Reference the full game stylesheet only through `src/lib/game-stylesheet.ts` (`?url`); a second plain `import "@/styles.css"` makes server and browser builds name the asset differently and game pages link a missing stylesheet.
- Select home, store, tables, editorial or gameplay CSS in the root SSR head; shared public sources stay explicit, so route navigation preserves first-paint styling without downloading unrelated utilities.
- New-career catalog hydration starts at club selection, not root startup; bundled league identities remain available while optional catalog enrichment loads.
- Go and C#/.NET WebAssembly pilots were measured and rejected (`docs/report-2026-11-03-speed-and-wasm-pilots.md`); TypeScript stays the only runtime for game logic unless a new pilot beats that baseline.
- Move MatchSim behaviour into `src/game/sim-*.ts` modules as functions that take the sim (shared members marked `@internal`, not `private`), copying code verbatim and confirming same-seed parity against the previous engine; this shrinks sim.ts without changing draw order or replays.
- Split oversized modules into sibling files (`career-*.ts`, `apifootball-*.server.ts`, `players/PlayerStudioScene.tsx`, `features/match/*`) while the original file re-exports the public API; existing imports stay valid and each piece can be tested alone.
- Keep fatigue cadence shared between gait sampling and the visual motion clock; mismatched clocks cause foot sliding across LODs.
- Submit chat reports through the authenticated community function and validate targets and rate limits in the database; local hiding alone is not a report.
- Every accepted career save is hash-linked to the previous one by a database trigger (`careers.chain_hash`, ledger `career_save_chain`); clients never compute or send the hash, so a forged or replayed save cannot fake the chain.
- Keep career tutorial guidance lazy-loaded from GameShell and separate from reward authorization; local lesson completion must never mint currency.
- Keep stadium scene composition in `stadium/StadiumScene.tsx` and renderer lifecycle in `Stadium3D.tsx`; this preserves one Canvas owner while keeping rendering modules focused.
- Keep paid tactical-training multipliers round-scoped and non-stacking; old saves without an upgrade retain identical training behavior.
- Keep coach office previews derived from applyWeekAction and results from matchLog; this avoids divergent effects and history lost on remount.
- Preserve career CSS cascade through ordered shell/screens/office imports; splitting files is organization, not a claim of fewer downloaded bytes.
- Resolve Firebase connector web identity atomically and use a dedicated messaging worker scope; this prevents mixed-project tokens and replacing the offline worker.
- Derive tutorial completion from committed career evidence separately from manual review marks; neither grants rewards or changes a save.
- Keep late cutscene voice responses cacheable without extending the playback deadline; optional audio must not hold up dialogue.
- Keep club portrait export mechanics and athlete tab metadata outside their page owners; save and renderer lifecycle remain owned by the existing pages.
- Keep creation step navigation controlled by each creator and style/objective panels presentation-only; validation, save ownership and deterministic outcomes remain in their existing owners.
- Keep measures and colours on the scale of `src/design-system.css` and give a container its waiting, empty and error states through `ui/content-state.tsx`; `scripts/design-scale.test.mjs` fails when a finished screen leaves the scale or the rest grows.
- Keep career pages mounted with `ready ?? settling` while their own save lands and hold their controls with `locked`; unmounting them loses filters, focus and the message that confirms the change.
- A 3D match keeps the career object it began with (`src/features/match/match-session.ts`) and adds the round to the newest save at the end; a background reread of the save must never restart the match, and a refused save keeps the report open with its error.
- Treat an unreadable replay gallery as an error, never as an empty one: `saveReplay` would write over the stored matches.
- The clubs of a league in a career come from `leagueClubIds(state, id)`, never from the catalog: a correction of the catalog waits for the next season, so a save never loses the clubs on its calendar.
- A correction that takes a club out of its only league keeps its identity in `src/game/data/former-clubs.ts`, at the end of `CLUBS`; careers that manage it must still finish their season.
- Offer a job, or hand over a club, only when `playsThisSeason` is true: Série D changes its clubs every year, and a club without matches can never close a season.
- Await `loadMoreLeagues()` before listing leagues, opening a save or computing a season; page and worker must see the same leagues, or one seed gives two seasons. Late leagues stay out of online rooms and out of the first download.
- Free play lives in its own device slot (`src/lib/career-slot.ts`): it never reaches the account, coins, achievements, rankings or the normal save, and a save marked `sandbox` stays marked.
