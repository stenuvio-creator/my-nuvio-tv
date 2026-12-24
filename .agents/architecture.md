# Architecture

How Nuvio TV Smart is put together. For "where is X" see [codebase-map](codebase-map.md); for product terms see [domain-glossary](domain-glossary.md).

## Big picture

A TV-first media center: vanilla JavaScript (ESM), HTML and CSS — no framework and no runtime dependencies in the shipped app. One source tree ships as three platform packages (Tizen WGT, webOS IPK, Vega `.vpkg`) and, inside each package, as **two JavaScript bundles**, so the same app runs on Chromium 38 through current.

## Boot sequence

```
index.html
  -> boot-guard.js        NuvioBootGuard: splash, boot-error overlay, device/locale
                          normalization, bundle selection
      -> core-js[.legacy].bundle.js
      -> nuvio.env.js     globalThis.__NUVIO_ENV__ (generated at build from local.properties)
      -> app.bundle[.legacy].js   js/app.js composition root
           (legacy only: whatwg-fetch + js/platform/legacyDomShims.js prepended)
```

`js/app.js` runs `bootstrapApp()` on DOMContentLoaded: `renderAppShell()` (injects every `.screen` div), `Platform.init()`, storage hydration, `I18n.init()`, `Router.init()`, `PlayerController.init()`, `FocusEngine.init()`, theme, streaming-library warmup, then `AuthManager.bootstrap()` drives the first route (auth / profile selection / home).

**Bundle choice** (`boot-guard.js`, `resolveAppBundle()`): legacy when Chromium major < 56 (`MODERN_BUNDLE_MIN_CHROMIUM`, asserted at build to match `scripts/compatibilityPolicy.mjs`); no Chromium token -> Tizen major < 4 legacy, else modern; unknown engine -> legacy. When launched from a staged update, `window.NuvioUpdateLoader.fromUpdate.bundleRuntime` overrides detection. The same logic selects the core-js bundle.

`js/app.legacy.js` is literally whatwg-fetch + `js/platform/legacyDomShims.js` + `js/app.js`; `scripts/build.mjs` bundles it to `app.bundle.legacy.js` through the ES5 pipeline (see [build-and-release](build-and-release.md)).

## The `js/` layers

| Layer           | Responsibility                           | Key modules                                                                                                                                                                               |
| --------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `js/bootstrap/` | First paint only                         | `renderAppShell.js`; `renderAddonRemotePage.js` (standalone "addon remote" page)                                                                                                          |
| `js/core/`      | Framework-free services and domain logic | `player/playerController.js` (+ numbered method splits), `debrid/*`, `streams/*`, `p2p/*`, `usenet/*`, `profile/profileManager.js`, `update/updateController.js`, `storage/localStore.js` |
| `js/data/`      | Persistence + network                    | `local/*Store.js` typed stores, `repository/*` (stream/catalog/meta/watchProgress/trakt/...), `remote/api`, `remote/supabase`, `mediaserver/`                                             |
| `js/domain/`    | Pure models + repo contracts             | `model/stream.js`, `meta.js`, `watchProgress.js`, `addon.js`; `repository/*Repository.js` contract strings                                                                                |
| `js/i18n/`      | Locale loading/application               | `index.js` (`I18n`), `genreLabels.js`; bundles built by `scripts/buildI18nBundles.mjs`                                                                                                    |
| `js/platform/`  | Platform adapters and capabilities       | `index.js` `ADAPTERS` registry (vega/browser/webos/tizen), `tizen/`, `webos/`, `vega/`, `tvAdaptiveTier.js`, `pluginServiceClient.js`, `legacyDomShims.js`                                |
| `js/routes/`    | Lazy route chunks                        | `playerChunk.js` -> `dist/chunks/player.js`, loaded via `ui/navigation/routeChunkLoader.js`                                                                                               |
| `js/runtime/`   | Env + startup                            | `env.js` (ships as `nuvio.env.js`), `loadStreamingLibs.js` (HLS/DASH warmup), `startupScheduler.js`                                                                                       |
| `js/ui/`        | DOM layer                                | `navigation/router.js`, `navigation/focusEngine.js`, `screens/*`, `components/`, `theme/`, `images/`, `ambient/`                                                                          |

## Runtime wiring

There is no framework and no central event bus. Wiring is:

- **Globals** — `window.NuvioBootGuard`, `window.NuvioUpdateLoader`, `globalThis.NuvioRouteChunks` (lazy route registry), `__NUVIO_ENV__` (config, re-exported by `js/config.js`: Supabase, TMDB, Trakt, SIMKL, MDBList, AniSkip, Premiumize...), `__NUVIO_PLATFORM__` (set in index.html / boot-guard, read by `js/platform/index.js`), `__NUVIO_APP_VERSION__`, `__NUVIO_SHARED_MODULES__` (chunk dedupe).
- **DOM CustomEvents** on `globalThis`/`document` — `nuvio-route-changed`, `nuvio:beforeExitApp`, `nuvio:media-servers-changed`, `nuvio-update-preference`, `nuvio:server-watched-failed`; auth state via `AuthManager.subscribe(...)`. `Router` is de-facto app state.
- **Storage stack** — `js/core/storage/localStore.js` (localStorage wrapper with quota reclaim over `REBUILDABLE_KEYS`, plus backup and IndexedDB helpers); `js/data/local/*Store.js` are typed stores on top; profile-scoped stores wrap `js/data/local/profileScopedStore.js` (envelope packing + sync debounce).
- **Registries and singletons** — platform `ADAPTERS` (`js/platform/index.js`), routes (`Router.routes` + `NuvioRouteChunks`), exported singletons (`PlayerController`, `AuthManager`, `watchProgressRepository`).

Large classes follow a house **split-methods** convention: `*Methods-NN-*.js` / `*Helpers-NN-*.js` files merged into the class via `Object.assign`/spread (e.g. `router.js`, `playerController.js`, every big screen). See [conventions](conventions.md).

## Platform model

`js/platform/index.js` picks one adapter (vega / browser / webos / tizen) from `__NUVIO_PLATFORM__`; everything platform-specific — playback engines, capabilities, service bridges — hangs off it. Capability support is intentionally version-dependent (Tizen 3-6+, webOS 3-6+, Vega 2.0): the matrix is in the README, the shared constraints in [pitfalls](pitfalls.md).

Playback engines (`js/core/player/engines/`): `platformAvplayEngine.js` (Tizen AVPlay), `hlsJsEngine.js`, `dashJsEngine.js`, `nativeVideoEngine.js` (webOS `<video>` / media service path). Native companions (torrent/P2P EngineFS, plugin fetch proxy, media runtime) live in `services/` and are bridged via `js/platform/pluginServiceClient.js` and the platform resolvers in `js/core/p2p/`.

## Self-update flows

Each platform has its own path (GitHub Releases as the source of truth): Tizen stages a WGT diff under `wgt-private` and swaps the base at boot via an ES3 `update-loader.js`; webOS downloads an IPK through the companion service and installs it via `com.webos.appInstallService`; Vega swaps a UI ZIP held in IndexedDB (the native `.vpkg` cannot replace itself). Full detail: [build-and-release](build-and-release.md#self-update-flows).
