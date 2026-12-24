# Build, packaging & release

## Prerequisites

- Node.js `^22.22.3 || ^24.15.0 || >=26.0`, npm.
- Packaging extras: Tizen Studio/Web CLI + a security profile (store WGT only), `@webos-tools/cli` (ares, for webOS IPK), Vega SDK 2.0 on PATH (`.vpkg`).

## Configuration: local.properties

Untracked `local.properties` (template: `local.example.properties`) supplies API endpoints and keys. `scripts/envProperties.mjs` compiles it into `dist/nuvio.env.js`, seeding `globalThis.__NUVIO_ENV__` (consumed via `js/config.js`). Keys include `NUVIO_SUPABASE_URL/ANON_KEY/FALLBACK_URL`, `TV_LOGIN_WEB_BASE_URL`, `DEVICE_LOGIN_WEB_BASE_URL`, `YOUTUBE_PROXY_URL`, `TRAILER_API_URL`, `INTRODB_API_URL`, `IMDB_RATINGS_API_BASE_URL`, `TMDB_API_KEY`, `TRAKT_CLIENT_ID/SECRET`, `SIMKL_CLIENT_ID/APP_NAME`, `MDBLIST_CLIENT_ID`, `PREMIUMIZE_CLIENT_ID`, avatar/supporters URLs, `SPONSOR_NAMES`. Without a real file the example is used with a warning; `NUVIO_REQUIRE_LOCAL_PROPERTIES=1` fails instead. **Never commit `local.properties`.**

## npm run build

`scripts/build.mjs` emits `dist/`:

| Output                                          | Notes                                                                                                                                                                                        |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app.bundle.js`                                 | esbuild IIFE, target Chromium 56 (`scripts/compatibilityPolicy.mjs`)                                                                                                                         |
| `app.bundle.legacy.js`                          | esbuild `es5` + Babel (`@babel/preset-env` targets Chromium 38, transform-runtime, optional-chaining/nullish plugins); `playerRoute.js` swapped for `playerRouteLegacy.js`                   |
| `chunks/player.js`                              | Lazy route chunk (`scripts/routeChunks.mjs`): two-pass esbuild; shared modules are re-exported from the eager bundle; the build **fails** if a chunk duplicates eager modules                |
| `css/bundle.css`                                | css/ concatenated base -> layout -> components-N -> themes; PostCSS: custom-properties preserved with static fallbacks, autoprefixer for Chrome 38, logical/flex-gap/grid fallbacks, cssnano |
| `core-js.bundle.js`, `core-js.legacy.bundle.js` | Loaded separately; the app bundle is asserted to contain no core-js                                                                                                                          |
| libs                                            | `hls.min.js`, `dash.all.min.js`, `ass.min.js`, `quickjs-emscripten.global.js` + `quickjs-mvp.wasm`, `libbitsub_bg.wasm`                                                                      |
| `assets/runtime/*`                              | `plugin-worker.js`, `subtitle-autosync-worker.js`                                                                                                                                            |
| `res/i18n`                                      | Locale bundles (`scripts/buildI18nBundles.mjs`)                                                                                                                                              |
| `nuvio.env.js`                                  | From `local.properties` (above)                                                                                                                                                              |
| `index.html`                                    | Rewritten to reference bundle.css, boot-guard.js, youtube-proxy.html, appinfo.json, assets, res                                                                                              |

`boot-guard.js` picks modern vs legacy at runtime (see [architecture](architecture.md#boot-sequence)).

## Dev loop

- `npm run serve` — static server on `0.0.0.0:4173` (HOST/PORT env), prefers `dist/` copies over source, spawns the webOS media runtime (`services/webos/runtime/media-http.cjs`, ports 2710-2714; `NUVIO_DISABLE_MEDIA_RUNTIME=1` skips). No watch mode: rerun `npm run build` after edits.
- `npm run sync:tizen` / `npm run sync:webos` — `scripts/sync-wrapper.mjs --path <abs wrapper project>` copies `dist/` bundles into an existing platform wrapper project and regenerates its index.html/main.js (sets `window.__NUVIO_PLATFORM__`), syncing icons/splash and installing services. webOS: installs `space.nuvio.webos.service`. Tizen: enginefs + plugin services + `wrt:service` markup.
- `npm run install:webos` / `logs:webos` / `inspect:webos` — ares wrappers (`scripts/aresCli.mjs` over `@webos-tools/cli`) to install the IPK, capture logs, open the inspector (default app id `space.nuvio.webos`).
- `npm run media:webos-sim` — run the media HTTP runtime standalone for local simulation.

## Packaging

| Command                          | Artifact                                                                                                                                                                                                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run package:tizen`          | `NuvioTV001_<version>.wgt` — unsigned "development" archive (the Nuvio TV Installer signs per TV). Embeds `update-loader.js` + `update.json` for self-update; webOS CSS pruned. Shell files (index.html, config.xml, icon.png, update-loader.js) are never replaced by updates |
| `npm run package:tizen:store`    | Signed store WGT via `tizen package -s <profile>` (TIZEN_SECURITY_PROFILE or --sign-profile); **must** include EngineFS + Plugin services (hard error otherwise); no self-update manifest (store updates only)                                                                 |
| `npm run package:webos`          | `space.nuvio.webos_<version>_all.ipk` (1920x1080; `--resolution=1280x720` variant) with companion + plugin services                                                                                                                                                            |
| `npm run package:vega`           | build + `scripts/stage-vega.mjs` + `scripts/build-vega.sh armv7` -> `vega/build/NuvioTV-Vega-armv7-<version>.vpkg` (companion bundled by esbuild with Node shims; workers/wasm/i18n inlined)                                                                                   |
| `npm run package:vega:simulator` | aarch64 `.vpkg` for the Vega simulator (Apple Silicon)                                                                                                                                                                                                                         |

`scripts/vega-web-package.mjs` also emits `NuvioTV-Vega-UI-<version>-<shell-fingerprint>.zip` — the shell-matched web interface used for UI-only updates.

## services/ (native companions)

| Path                     | Role                                                                                                                                                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `services/webos/`        | `space.nuvio.webos.service` IPK: media HTTP runtime (DTS transcode, image proxy, Supabase proxy, dev-mode renewal, app-update installer) + luna service methods (`tracks`, `subtitleText`, `appUpdateStatus`, ...) — constrained to Node 8 on webOS 4/5 |
| `services/webos/plugin/` | `space.nuvio.webos.plugin.service` IPK: plugin fetch proxy                                                                                                                                                                                              |
| `services/tizen/`        | `enginefs-service.js` (torrent/P2P local HTTP), `plugin-service.js` (fetch proxy on 2711 over `services/plugin-http.cjs`), `service-refresh-watch.cjs`; Tizen 5.5 services run on Node 4                                                                |
| `services/` root helpers | `plugin-http.cjs` (shared proxy core), `plugin-ca.pem` (TLS roots for old Node), `phone-config.cjs`, `subtitle-font-upload.cjs`, `custom-poster-config.cjs` — keep these ES5-compatible (they run on Node 4)                                            |

## Self-update flows

All three check GitHub Releases (`js/core/update/appUpdateService.js`), then diverge:

- **Tizen** — `tizenSelfUpdate.js` range-reads the release WGT and downloads only files whose SHA-256 differs per `update.json` into `wgt-private/nuvio-update/<version>/`; the ES3 `update-loader.js` (shell 2) points `<base>` at the newer copy at boot (2 trials, 60 s ready-gate, rollback to the package copy). Applied at next start or when the app is hidden. Shell files are never replaced — updates touching them need a manual install.
- **webOS** — `webosDirectInstaller.js` has the companion service download the IPK (GitHub URLs only, 64 MiB cap, streamed SHA-256 verify, staging in `/media/developer/temp`) and install via `luna://com.webos.appInstallService/dev/install`, relaunching the app afterwards. webOS 3/4 fall back to `homebrewUpdateInstaller.js` (Homebrew Channel) or manual install.
- **Vega** — the native `.vpkg` cannot replace itself: the UI ZIP is downloaded, SHA-256 verified against the release digest, stored in IndexedDB (two slots) and trialed at next launch (45 s watchdog, rollback to last good or bundled UI). Native package updates go through Nuvio TV Installer / Amazon Appstore.

More detail: `docs/webos-updates.md`, `docs/vega-updates.md`.

## Releases

- `npm run build:on-release` — `scripts/release-build-poller.mjs` (release build polling helper).
- Release notes: `scripts/generate-release-notes.sh` (+ `generate_release_notes.py`, `release_notes/`, `release_notes_test/`), `release-metadata.sh`.
