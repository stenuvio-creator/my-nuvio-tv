# Conventions

How code is written in this repo. Hard constraints that break builds/TVs: [pitfalls](pitfalls.md). Test mechanics: [testing](testing.md).

## Commits and branches

- **Conventional Commits, lowercase**: `type(scope): summary` — e.g. `fix(streams): detect TorBox configured inside add-on install URLs`. Types in use: `feat`, `fix`, `chore`, `revert`, `i18n(es)`/`i18n(fr)`; scopes are feature/area names (`streams`, `player`, `webos`, `menu-editor`, `sidebar`, `home`, ...).
- The body explains **why**, not just what. Reference issues where relevant.
- Branches for upstream-bound work look like `fix/NNN-description` (see merge history).
- `CONTRIBUTING.md` is the **upstream** PR policy (strict: bug-fix/translation-focused PRs only). Local fork work is not bound by it, but keep changes surgical if you expect to merge upstream later.

## JavaScript

- ES modules only (`"type": "module"`), **lowerCamelCase** file names, **named exports** (no default-export style).
- No framework and no build-time magic beyond the two bundle pipelines: write plain DOM code.
- Large classes use the house **split-methods** convention: keep the class in `<name>.js` and move groups of methods into `<name>Methods-NN-kebab-description.js` (or `<name>Helpers-NN-*.js`, `<name>Context*.js`, `<name>Feature-*.js`), merged via `Object.assign`/spread. NN orders the splits. Examples: `js/ui/navigation/routerMethods-02-*.js`, `js/ui/screens/home/homeScreenMethods-13-mount-trailer-layer.js`, `js/core/player/playerControllerMethods-NN-*.js`.
- Modern syntax is fine in source (optional chaining, nullish coalescing, ...): the legacy pipeline lowers it. What is banned outright lives in [pitfalls](pitfalls.md#es5-legacy-rules) — mostly regex/engine features Babel cannot fix.
- Module singletons are normal (`PlayerController`, `AuthManager`, repositories). Cross-module communication goes through DOM CustomEvents and subscriptions, not a message bus (see [architecture](architecture.md#runtime-wiring)).

## Naming

- Tests: `<source>.test.mjs` colocated with the source; standalone harnesses `scripts/test-<topic>[-<platform>][-parity].mjs`.
- Test descriptions read as behavior sentences: `"a var() defined on the same rule gets a static twin before it"` — describe behavior, not method names.
- Screens: `<x>Screen.js` inside `js/ui/screens/<area>/`.

## CSS

- Single stylesheet pipeline: `css/base.css` -> layout -> components-N -> themes, concatenated to `dist/css/bundle.css`. Every custom-property token used anywhere must be **defined** in `css/base.css` (theme-manager derived) — tests enforce this.
- `var()` is fine: the build emits static twins (`postcssCustomProperties({ preserve: true })` + `scripts/legacyCustomPropertyFallbacks.mjs`) plus fallbacks for flex `gap`, `grid-gap`, logical properties and `:focus-within`.
- Colors: comma form `rgb(var(--x), a)` only — the space-separated modern syntax is invisible on Tizen 5 (see [pitfalls](pitfalls.md#css-rules)).
- Platform selector classes (`legacy-tizen`, `tizen-tv`, `legacy-webos*`, `webos-unpromoted-home-tracks`, ...) are stripped per package by `scripts/pruneCssForPlatform.mjs`. When you add a new platform class, teach the pruning script and its tests.

## i18n

- Android-style resources: base `res/values/strings.xml` (~4.3k strings), translations `res/values-XX/strings.xml` (35+ locales; `SUPPORTED_LOCALES` in `js/i18n/index.js`). `scripts/buildI18nBundles.mjs` compiles them into `dist/res/i18n`.
- `I18n.t()` takes flat keys or dotted names (`KEY_ALIASES`); plurals are `key_one` / `key_other` via `getQuantityString`.
- A new user-visible string means adding `<string name="...">` to the base file (translations follow; translation-only PRs are welcome). Screens must use declared keys — `js/i18n/screenStringKeys.test.mjs` fails on undeclared keys, missing `values-ro` parity, or hard-coded English in screens.

## Formatting and lint

- Prettier (`.prettierrc.json`): `printWidth: 100` — 140 for split-methods/helper-style files via overrides — semi, double quotes, no trailing commas. `.prettierignore` excludes `dist`, `res`, `assets`, `services/**/runtime`, package artifacts and local agent state (`.claude`, `.opencode`, `.orchestration`).
- ESLint (`eslint.config.mjs`): `@eslint/js` recommended + Prettier compat, `ecmaVersion: latest`, `no-unused-vars` with `^_` ignores, empty catch allowed.
- Husky `pre-commit` runs **format check only** — `prettier --check` on staged files. It does not run lint or tests; run those yourself.
- Commands: `npm run format` / `npm run format:check`, `npm run lint` (home incremental + runtime).
