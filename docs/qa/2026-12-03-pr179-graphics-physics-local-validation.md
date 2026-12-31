# PR #179 — graphics/physics audit checkpoint (2026-12-03)

Scope: isolated worktree at PR HEAD `5609673c3012ca009210fa03dbaa98b4b13256a4`.
No production deployment or merge. No modification of a pre-existing dirty checkout.

## Changes

- Stadium seat row atlas: 8 → 16 distinct deterministic seats per repeat, mixing home, away and muted neutral seat colours; retain physical 0.55 m seat scale and 512 × 128 RGBA atlas. This reduces the strongly repetitive club-colour pattern without increasing texture dimensions or the number of draw calls.
- Grandstand texture cache: replace unlimited base atlas map with six-idle-entry ownership-aware cache. A mounted stand retains the base texture while it uses cloned UV transforms.
- Match physics: freeze shared shot profile definitions to avoid state contamination between matches; sanitize non-finite and negative tackle inputs before writing ball impulses, while preserving legitimate tackle speeds and direction.
- Portable graphics evidence: opt-in, allowlisted `REALISM_ANGLE=vulkan` for native Windows Chromium capture; default ANGLE backend remains D3D11. No Windows-wide GPU preference change.

## Verified tests

- RED before implementation: seat palette module missing; shared shot profile mutable; invalid tackle speed created NaN; Vulkan ANGLE option absent.
- GREEN after implementation: 65 Vitest tests in six targeted suites; five Node graphics runtime tests; TypeScript `tsc --noEmit`; ESLint and Prettier for changed TypeScript; `git diff --check`; Windows graphics Vite build succeeded.
- Two 30-second, 1280 × 720, high-quality Intel Iris Xe WebGL2 captures completed, both with procedural fallback assets and zero reported page JS errors.
- Chrome ANGLE hardware probe: `d3d11` = Intel Iris Xe; `gl` = Intel Iris Xe; `d3d12` = no usable WebGL2 context; `vulkan` = NVIDIA RTX 4060 Laptop GPU.

## Performance observations, NOT comparable GPU gains

| Run | GPU | Mean FPS | p95 ms | p99 ms | 1% low FPS | Longest frame ms | Frames |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Seat atlas before | Intel Iris Xe D3D11 | 33.33 | 26.5 | 121.7 | 1.01 | 5058.1 | 1000 |
| Seat atlas after | Intel Iris Xe D3D11 | 33.70 | 31.7 | 136.9 | 1.40 | 4395.0 | 1011 |
| Seat atlas after, native GPU | NVIDIA RTX 4060 Vulkan | 78.13 | 17.1 | 23.7 | 8.67 | 1526.4 | 2326 |

Protocol: 5 s warmup, 30 s frame campaign, fixed broadcast seed `graphics-broadcast-v1`, worker on, 1280 × 720, DPR1, high preset, manual/adaptive off, controlled procedural textures. Frame-campaign coverage complete. Chrome + Windows may schedule screenshot and shader compilation tasks differently; these single-run figures DO NOT prove causal speedup, stable 1% low, or a 60 FPS production acceptance. Windows evidence is saved outside Git in `verification/realism-data-20261022/{gpu-before,gpu-after,rtx4060-after}/`.

## Remaining P0/P1 gates

- Staging local `/api/health` returned `503 missing_configuration` (auth/serverCredentials/database false); keep production bindings and credentials separate.
- Full authenticated route-by-route E2E, Stripe sandbox, 1×1 and 2×2, four-browser external QA (Cloudflare challenge), video of complete 3D match, worker/physics benchmark series, asset delivery validation (fallback mode intentionally forces expected 404s), independent review and backup restore remain unverified.
- RTX 4060 captured on Vulkan but frame-time spikes and 1% low remain unacceptable; compare equivalent repeated runs (at least three per candidate, randomized/ABBA) and obtain GPU profiling before claiming performance gains.
- CI status at BASE commit was 12 green jobs; NEW commit requires fresh independent CI and CodSpeed gates.
- Do not merge or deploy production until gates pass.
