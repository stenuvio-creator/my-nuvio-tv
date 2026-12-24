# Workflows

Recipe checklists for common tasks. Command reference: [build-and-release](build-and-release.md); rules: [pitfalls](pitfalls.md), [conventions](conventions.md).

## Before anything else

1. Skim [pitfalls](pitfalls.md) for the area you're touching (legacy JS, CSS, tests, i18n, TV UI).
2. Find the code: the feature table in [codebase-map](codebase-map.md), then [domain-glossary](domain-glossary.md) for vocabulary.

## Definition of done (every task)

1. `npm run build` — green.
2. `npm test` — green (functional + plugins + perf).
3. Area suites when touched: `test:ambient` (ambient/Tizen idle), `test:boot-guard` (boot/loader), `test:android-parity` (behavior shared with Android TV).
4. `npm run lint` and `npx prettier --check` on your files (the pre-commit hook checks staged files only).
5. Commit: small, `type(scope): summary`, body explaining why. No push/PR unless explicitly asked.

## Fix a bug

1. Find the reference behavior — parity tests often encode it (`scripts/test-*-parity.mjs`); check `git log` for recent regressions in the area.
2. Locate code via the feature table; read the split-methods files around the call site.
3. Write a failing test first (colocated `.test.mjs` for module behavior, `scripts/test-*.mjs` for flows) — **register it in `package.json`**.
4. Fix; run the test file, then the relevant suite plus `npm test`.
5. If the behavior is shared with Android TV or another platform, update/extend the parity test.

## Add or change a feature

1. Choose layers: pure logic -> `js/core/`, data access -> `js/data/repository|local|remote`, models -> `js/domain/model`, DOM -> `js/ui/`.
2. Keep screens split (`<x>ScreenMethods-NN-*.js`) once they grow; follow the numbering.
3. User-visible strings -> `res/values/strings.xml` (never hard-code).
4. Respect the focus model (`js/ui/navigation/focusEngine.js`) and the perf budgets (`test:perf`).
5. Tests + registration + suites, as above.

## Change CSS / UI

1. TV-first: assume remote control, 1080p overscan, Chromium 38 rendering. A "small polish" change can break navigation — prove a glitch fix with before/after behavior.
2. Add tokens to `css/base.css`; use comma-form `rgb()`; rely on the build fallbacks for gap/logical/:focus-within.
3. New platform class? Teach `scripts/pruneCssForPlatform.mjs`.
4. Run `npm run test:perf` (CSS cost guards) and `npm run build`.

## Add a test

1. Colocated `.test.mjs` (unit) or `scripts/test-*.mjs` (flow/artifact).
2. Name assertions as behavior sentences.
3. **Add the file to the right suite list in `package.json`** or it will not run.
4. Run just the file (`node --test <file>` / `node scripts/test-<x>.mjs`), then the suite.

## Add or update strings / locales

1. Base file: `res/values/strings.xml`. Plurals: `key_one` / `key_other`.
2. Keep `values-ro` and other locales in step where cheap; `screenStringKeys.test.mjs` enforces key usage and `values-ro` parity.
3. `npm run build` regenerates `dist/res/i18n`; the string-key test runs in `npm test`.

## Package & test on a real TV

1. `npm run build`, then `npm run package:tizen` / `package:webos` / `package:vega` (see [build-and-release](build-and-release.md#packaging)).
2. Or hot-copy into an existing wrapper: `npm run sync:tizen -- --path <wrapper>` / `npm run sync:webos`.
3. webOS device ops: `npm run install:webos`, `logs:webos`, `inspect:webos`; local preview with `npm run serve` (serves `dist/`).

## Debug playback / streams

1. Vocabulary first: [domain-glossary](domain-glossary.md) (stream resolution, debrid, EngineFS, binge groups, mode gate).
2. Data path: `streamRepository` (fan-out) -> `js/core/streams` (rank/present) -> stream screen -> `PlayerController` engines.
3. Platform engines differ (AVPlay / hls.js / dash.js / native video) — check `js/core/player/engines/` and the platform adapter before assuming shared behavior.
4. On-device logs matter: `logs:webos` (or the TV's own log export); several stream modules log decisions for on-device debugging.

## Merge upstream / sync the fork

1. Expect conflicts in `package.json` test lists and split-methods files — keep both sides' tests registered.
2. Keep fork-local features (menu-editor, sidebar pages, grid views, ...) isolated in their own files/scopes so upstream merges stay small.
3. Never resolve a conflict by dropping a test registration.
