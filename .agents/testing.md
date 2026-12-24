# Testing

Node's built-in runner (`node --test`) plus plain-Node harness scripts. There is no browser test runner: DOM-less simulations bundle production code with esbuild and run it in `vm`.

## Test file styles

| Style                | Location                            | Use for                                                                                                                                                                                        |
| -------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colocated unit tests | `js/**/*.test.mjs`                  | One module's behavior. `node:test` + `node:assert/strict`, named after the source (e.g. `js/data/local/storeReadMemoization.test.mjs`)                                                         |
| Standalone harnesses | `scripts/test-*.mjs` (a few `.cjs`) | Integration flows, build-artifact checks (`scripts/test-legacy-bundles.mjs` reads `dist/`), cross-module simulations (`scripts/test-oct16-ui-parity.mjs` bundles prod code via esbuild + `vm`) |

Two runner styles exist among harnesses: `node --test`-compatible (uses `test()`) and plain `node` (top-level asserts, prints a success line, throws on failure). Follow whichever the neighbouring harnesses use.

## Suites

| Command                       | Covers                                                                                                                                                                                                                                                                                                             | In `npm test`?                            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| `npm test`                    | Functional/correctness across auth, sync, playback, i18n, updates, media-server, ... then `test:plugins` and `test:perf`                                                                                                                                                                                           | the gate itself                           |
| `npm run test:perf`           | Perf budgets and build artifacts: constrained-TV CSS cost, caches/lazy loaders/adaptive tiers, then the legacy-bundle guards (`test-legacy-bundles.mjs`, `test-legacy-native-builtins.mjs`, `test-legacy-custom-property-fallbacks.mjs`, `test-css-custom-property-definitions.mjs`, `test-legacy-css-colors.mjs`) | yes (chained)                             |
| `npm run test:plugins`        | Plugin runtime/pool/worker/settings-sync, webOS/Tizen plugin services, CSS fallback helpers                                                                                                                                                                                                                        | yes (chained; runs `npm run build` first) |
| `npm run test:ambient`        | Tizen ambient screensaver/exit, legacy-Tizen ambient, `test-oct16-ui-parity.mjs`                                                                                                                                                                                                                                   | no — run when touching ambient/Tizen idle |
| `npm run test:boot-guard`     | `boot-guard.js` bundle selection/splash/focus + webOS timezone shim                                                                                                                                                                                                                                                | no — run when touching boot/loader        |
| `npm run test:android-parity` | Behavior parity with the sibling Nuvio Android TV app (trakt, calendar, chapters, search, player, ...)                                                                                                                                                                                                             | no — run when touching shared behavior    |

Suites chain separate `node --test` processes with `&&` on purpose: many tests stub `globalThis.localStorage` / `__NUVIO_ENV__` and rely on process isolation.

## Running things

```bash
npm test                      # functional + plugins + perf (the gate)
npm run test:perf             # perf budgets + legacy artifact guards
npm run test:plugins          # plugin runtime (builds first)
npm run test:ambient          # Tizen ambient screensaver
npm run test:boot-guard       # boot guard + webOS timezone shim
npm run test:android-parity   # parity with Nuvio Android TV
node --test js/path/foo.test.mjs   # single colocated test
node scripts/test-foo.mjs          # single plain-style harness
```

**Registering new tests**: `package.json` lists test files **explicitly — there are no globs**. A new test file that is not added to a suite list never runs in `npm test`. This is the easiest way to ship a silent regression.

## Parity tests

`test-*-parity.mjs` assert this app matches a reference implementation (usually the Nuvio Android TV app) or behaves identically across platforms/containers:

- `scripts/test-webos-resume-back-parity.mjs` — webOS relaunch/Back must root navigation at Home like Android's nav graph.
- `scripts/test-parity-matroska-chapters.mjs` / `test-parity-mp4-chapters.mjs` — chapter parse/skip identical across containers.
- `scripts/test-deeplink-parity.mjs` — webOS launchParams vs Tizen launch deeplinks.

When changing behavior that has a parity twin, update/extend the parity test instead of asserting platform-specific quirks.

## Writing tests

- `node:test` + `node:assert/strict`; describe behavior in the test name (sentence style).
- Harness tests that need DOM bundle prod code with esbuild and drive it in `vm` (see `scripts/test-oct16-ui-parity.mjs`).
- Tests that stub `globalThis.localStorage` or `__NUVIO_ENV__` depend on process isolation — don't merge `node --test` processes to "speed things up".
- Build-artifact tests (`scripts/test-legacy-*.mjs`, chunk tests) need `npm run build` first; a stale `dist/` gives false results.
