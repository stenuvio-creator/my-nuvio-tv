# Pitfalls

Rules that silently break builds, old TVs, or tests. Read this before writing code. Style rules: [conventions](conventions.md); test mechanics: [testing](testing.md).

## ES5 legacy rules

The app ships two bundles; the legacy one must parse as ES5 (Chromium 38 baseline). `scripts/test-legacy-bundles.mjs` proves it and `scripts/test-legacy-native-builtins.mjs` scans all source.

**OK — transformed by the legacy pipeline:** optional chaining, nullish coalescing, modern syntax in general, the `s` (dotAll) regex flag (Babel rewrites it).

**Banned in source (Babel cannot fix these):**

- Regex: named capture groups, lookbehind, `\p{...}` / `\P{...}`, the `y` / `u` / `v` flags (one allow-listed try/catch `u` in `js/core/streams/pluginBingeGroup.js` — don't add more).
- Engine assumptions: Symbol.species / isConcatSpreadable semantics, `push`/`unshift` lengths >= 2^32, trim of U+180E, `JSON.parse` reviver `context.source`.

**Don't assume on old Tizen/webOS:** `fetch` and `AbortController` exist. The legacy bundle ships a fetch polyfill, but guard `AbortController` (see `scripts/test-legacy-request-timeouts.mjs`, `scripts/test-matroska-tracks-without-abort-controller.mjs`).

## CSS rules

- **Colors: comma form only** — `rgb(var(--x), a)`. The space-separated `rgb(var(--x) a)` syntax is invisible on Tizen 5 (`scripts/test-legacy-css-colors.mjs`).
- Every custom-property token used must be defined in `css/base.css` (theme-manager derived) or `test-css-custom-property-definitions.mjs` fails. `var()` itself is fine — the build emits static twins and fallbacks.
- Use standard `gap`, `grid-gap`, logical properties, `:focus-within` — the build adds legacy fallbacks (`html.no-flex-gap.no-css-grid` compound selectors). Don't hand-roll fallbacks.
- A new platform selector class (`legacy-tizen`, `tizen-tv`, `legacy-webos*`, ...) must be added to `scripts/pruneCssForPlatform.mjs` and its tests, or every package ships dead foreign-platform CSS.

## Build & bundle rules

- Never import core-js from app code — it loads as a separate bundle and the build asserts it is absent from `app.bundle.js`.
- A route chunk must not duplicate modules already in the eager bundle — `scripts/routeChunks.mjs` fails the build (shared code is re-exported via the expose plugin).
- `MODERN_BUNDLE_MIN_CHROMIUM` in `boot-guard.js` must match `compatibilityPolicy.chromiumVersion` (the build asserts it). Change both together.
- `boot-guard.js` and the `services/` helpers run on ancient engines/Node: keep `boot-guard.js` ES3-ish and the service helpers (root `*.cjs`) ES5 — "Tizen 5 runs this on Node 4", webOS 4/5 services run Node 8.

## Test rules

- **New tests must be registered in `package.json`** — suite lists are explicit (no globs). An unlisted test never runs.
- Tests that stub `globalThis.localStorage` / `__NUVIO_ENV__` depend on per-process isolation (suites chain separate `node --test` runs). Don't merge processes to "speed things up".
- Build-artifact tests (`scripts/test-legacy-*.mjs`, chunk tests) need `npm run build` first — a stale `dist/` gives false results.

## i18n rules

- No hard-coded English in screens — `js/i18n/screenStringKeys.test.mjs` enforces declared keys (and `values-ro` parity). New strings go into `res/values/strings.xml` first.

## TV / UI rules

- TV-first: every UI change can affect remote navigation, focus, overscan readability and perf on Chromium 38. Touch focus behavior only with `js/ui/navigation/focusEngine.js` in mind; keep the focus model intact (blur reset, exit transitions).
- Performance budgets are test-enforced (`npm run test:perf`): constrained-TV CSS cost, artwork lazy-load/rescale pools, hero/row rendering. New heavy DOM/CSS work will get flagged.
- Platform capability support is version-dependent (Tizen 3-6+, webOS 3-6+, Vega 2.0): torrent/P2P, plugins, subtitles and trailers vary. Don't gate on platform name alone — read the adapter (`js/platform/index.js`).

## Repo & process rules

- `local.properties` holds real API keys — never commit it, and never copy keys into code or tests.
- Packaged app identifiers, signing and release flow (appinfo/config.xml ids, `NuvioTV001`, `space.nuvio.webos`, update manifests) are off-limits without explicit approval — changing them orphans installed apps and updates.
- `CONTRIBUTING.md` is upstream's strict PR policy. If you plan to upstream a change, keep it surgical and bug-fix-shaped; fork-local features (menu-editor, sidebar pages, ...) are not upstreamable as-is.
- The workspace-level rules in the parent `AGENTS.md` still bind: build + tests green before claiming done, small commits that explain why, no `git push`/PR without an explicit request, no destructive git on uncommitted work.
