# Codebase map

Where everything lives. What the pieces mean: [architecture](architecture.md); product terms: [domain-glossary](domain-glossary.md).

## Repository root

| Path                         | What it is                                                                             |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| `index.html`                 | App shell entry; rewritten at build to reference bundle.css + the bundles              |
| `boot-guard.js`              | Pre-app boot logic; must run on the oldest supported engines                           |
| `js/`                        | All application source (~1300 files)                                                   |
| `css/`                       | Styles, concatenated into `dist/css/bundle.css` in a fixed order                       |
| `res/`                       | i18n strings (Android-style `values/strings.xml` + 35+ locales) and platform resources |
| `assets/`                    | Fonts, brand images, runtime workers                                                   |
| `scripts/`                   | Build/package/dev tooling **and** standalone test harnesses                            |
| `services/`                  | Packaged native services: webOS companion IPKs, Tizen EngineFS/plugin services         |
| `vega/`                      | Vega OS (Fire TV) shell project with its own engine packaging                          |
| `docs/`                      | Upstream platform notes: `vega-updates.md`, `webos-updates.md`                         |
| `dist/`                      | Build output (generated; also what `serve`/`sync` deploy)                              |
| `local.properties`           | Untracked local config/secrets (`local.example.properties` is the template)            |
| `package.json`               | npm scripts and the **explicit** test suite file lists                                 |
| `*.wgt` / `*.ipk` / `*.vpkg` | Local package artifacts (generated, gitignored)                                        |

## `js/` tree

| Path                                                                          | Contents                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `js/app.js`                                                                   | Composition root (`bootstrapApp()`); `js/app.legacy.js` adds fetch + DOM shims                                                                                                                              |
| `js/config.js`                                                                | Re-exports runtime config from `__NUVIO_ENV__`                                                                                                                                                              |
| `js/bootstrap/`                                                               | `renderAppShell.js` (all `.screen` divs), `renderAddonRemotePage.js`                                                                                                                                        |
| `js/core/addons/`                                                             | Home catalog assembly (`homeCatalogs.js`)                                                                                                                                                                   |
| `js/core/debrid/`                                                             | TorBox / Premiumize / Real-Debrid integration (auth, cache, resolve, file selection)                                                                                                                        |
| `js/core/streams/`                                                            | Pure stream presentation/selection: ranking, ordering, badges, binge groups, resume identity                                                                                                                |
| `js/core/player/`                                                             | Playback orchestration + engines (`engines/`), subtitles, `pluginRuntime.js`                                                                                                                                |
| `js/core/p2p/`                                                                | Torrent streaming resolvers (EngineFS on webOS/Tizen, `vegaTorrentService.js`)                                                                                                                              |
| `js/core/usenet/`                                                             | Newznab search/resolve (`newznabClient.js`, `usenetResolver.js`)                                                                                                                                            |
| `js/core/profile/`                                                            | `profileManager.js`, profile-scoped sync services, `profileSelectionScreen.js`                                                                                                                              |
| `js/core/update/`                                                             | Update check/install per platform                                                                                                                                                                           |
| `js/core/storage/`                                                            | `localStore.js` (localStorage + quota reclaim), backups, IndexedDB helpers                                                                                                                                  |
| `js/core/tracking/`                                                           | Badge indexes, library filters, watched-state rules                                                                                                                                                         |
| `js/core/tmdb/`, `js/core/calendar/`, `js/core/collections/`, `js/core/util/` | Enrichment, calendar policy, collection editing, shared utilities                                                                                                                                           |
| `js/data/local/`                                                              | Typed persistence stores (`*Store.js`), incl. `profileScopedStore.js`                                                                                                                                       |
| `js/data/repository/`                                                         | Orchestration/data-access: `streamRepository.js`, `addonRepository.js`, `catalogRepository.js`, `metaRepository.js`, `watchProgressRepository.js`, trakt/simkl/mdblist services                             |
| `js/data/remote/`                                                             | HTTP API clients (`api/`) and Supabase (`supabase/`)                                                                                                                                                        |
| `js/data/mediaserver/`                                                        | Emby/Jellyfin browse/scrobble/sync                                                                                                                                                                          |
| `js/domain/model/`                                                            | Pure model factories (`stream.js`, `meta.js`, `watchProgress.js`, `addon.js`)                                                                                                                               |
| `js/i18n/`                                                                    | Locale loader (`index.js`), genre labels, string-key tests                                                                                                                                                  |
| `js/platform/`                                                                | `index.js` adapter registry; `tizen/`, `webos/`, `vega/`; perf tiering; `pluginServiceClient.js`                                                                                                            |
| `js/routes/`                                                                  | Lazy route chunk entries (`playerChunk.js`)                                                                                                                                                                 |
| `js/runtime/`                                                                 | `env.js`, `loadStreamingLibs.js`, `startupScheduler.js`                                                                                                                                                     |
| `js/ui/navigation/`                                                           | `router.js` (+ `routerMethods-*`), `focusEngine.js`, `routeChunkLoader.js`                                                                                                                                  |
| `js/ui/screens/`                                                              | One dir per area: `home/`, `detail/`, `player/`, `stream/`, `settings/`, `library/`, `search/`, `catalog/`, `calendar/`, `collections/`, `menuEditor/`, `plugin/`, `account/`, `party/`, `supporters/`, ... |
| `js/ui/components/`                                                           | Dialogs, `sidebarNavigation*.js`, catalog rows, update banner/prompt                                                                                                                                        |
| `js/ui/theme/`, `js/ui/images/`, `js/ui/ambient/`                             | Theme manager, artwork lazy-load/rescale, ambient mode                                                                                                                                                      |

## Screens / routes

Route name -> screen class lives in `Router.routes` (`js/ui/navigation/router.js`); screens are `js/ui/screens/<area>/<x>Screen.js` (large ones split into `<x>ScreenMethods-NN-*.js`). Main routes: `home` (also `menu`), `detail` (`metaDetailsScreen.js`), `player` (`playerScreen.js`, lazy chunk), `stream` (stream picker), `settings`, `library`, `search`, `discover`, `calendar`, `collections`/`folderDetail`/`collectionEditor`, `menuEditor`, `plugins`/`catalogOrder`/`addonOrder`, `account`/`authQrSignIn`/`authSignIn`/`serverConnection`/`syncCode`, onboarding (`experienceModeSelection`, `essentialAddonSetup`), `castDetail`, `catalogSeeAll`, `tmdbEntityBrowse`, `trakt`, `supportersContributors`, `party`, `debugConsole`, `profileSelection` (in `js/core/profile/`).

## Feature -> location

| Feature                        | Where                                                                                                                                                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Stream resolution              | `js/data/repository/streamRepository.js` (+ `streamSearchSessionCache.js`); classification `js/core/debrid/streamResolution.js`                                                                              |
| Stream ranking/ordering        | `js/core/streams/` (`streamRanking.js`, `streamOrdering.js`, `streamBadgeRules.js`, `pluginBingeGroup.js`)                                                                                                   |
| Stream auto-play               | `js/core/streams/streamAutoPlaySelector.js`, `js/ui/screens/stream/streamScreenMethods-05-maybe-auto-resume-stream.js`                                                                                       |
| Player                         | `js/core/player/` (+ `engines/`); UI `js/ui/screens/player/`; lazy chunk `js/routes/playerChunk.js`                                                                                                          |
| Debrid                         | `js/core/debrid/`; settings `js/data/local/debridSettingsStore.js`                                                                                                                                           |
| Usenet                         | `js/core/usenet/`; sources `js/data/local/usenetSourcesStore.js`                                                                                                                                             |
| Torrent/P2P                    | `js/core/p2p/`; `js/platform/tizen/tizenEngineFsService.js`; trackers `js/core/p2p/defaultTorrentTrackers.js`                                                                                                |
| Addons                         | `js/data/repository/addonRepository.js`, `js/core/addons/homeCatalogs.js`, `js/data/remote/api/addonApi.js`                                                                                                  |
| Plugins                        | `js/core/player/plugin*.js` (`pluginManager.js`, `pluginRuntime.js`, `pluginWorker.js`, `pluginPolicy.js`), `js/platform/pluginServiceClient.js`, `js/data/local/pluginStore.js`; UI `js/ui/screens/plugin/` |
| Watch progress                 | `js/data/repository/watchProgressRepository.js`, `js/data/local/watchProgressStore.js`, `js/domain/model/watchProgress.js`; sync `js/core/profile/watchProgressSyncService.js`                               |
| Library & collections          | `js/data/repository/libraryRepository.js`, `js/core/tracking/libraryBadgeIndex.js`, `js/core/collections/`                                                                                                   |
| Profiles                       | `js/core/profile/profileManager.js`, `profileSelectionScreen.js`, `js/data/local/profileScopedStore.js`                                                                                                      |
| Sidebar / menu editor          | `js/ui/screens/menuEditor/menuEditorScreen.js`, `js/data/local/sidebarMenuStore.js`, `js/ui/components/sidebarNavigation*.js`                                                                                |
| Tracking (Trakt/Simkl/MDBList) | auth + scrobble services in `js/data/repository/`, badges/filters in `js/core/tracking/`                                                                                                                     |
| Metadata                       | `js/core/tmdb/`, `js/data/repository/metaRepository.js`, `imdbEpisodeRatingsRepository.js`                                                                                                                   |
| Media servers                  | `js/data/mediaserver/`                                                                                                                                                                                       |
| Subtitles                      | `js/core/player/subtitle*`, `ass*.js`, `bitmapSubtitleDecoder.js`, `js/data/repository/subtitleRepository.js`                                                                                                |
| Ambient mode                   | `js/ui/ambient/`                                                                                                                                                                                             |
| Watch party                    | `js/core/party/`, `js/ui/screens/party/partyScreen.js`                                                                                                                                                       |
| Updates                        | `js/core/update/`; UI `js/ui/components/appUpdatePrompt.js`, `updateBanner.js`; staged loader `scripts/tizen-update-loader.js`                                                                               |

## `scripts/` (tooling)

- **Build**: `build.mjs`, `routeChunks.mjs`, `buildI18nBundles.mjs`, `pruneCssForPlatform.mjs`, `legacyCustomPropertyFallbacks.mjs`, `compatibilityPolicy.mjs`, `envProperties.mjs`, `appMetadata.mjs`
- **Dev loop**: `serve.mjs`, `sync-wrapper.mjs`, `aresCli.mjs` + `ares-install-webos.mjs` / `ares-logs-webos.mjs` / `ares-inspect-webos.mjs`, `localhost-listen-patch.cjs`, `node24-ares-compat.cjs`
- **Packaging**: `package-tizen.mjs`, `package-webos.mjs`, `stage-vega.mjs`, `build-vega.sh`, `prepare-vega-*.sh`, `vega-web-package.mjs`
- **Release**: `release-build-poller.mjs`, `release-metadata.sh`, `generate-release-notes.sh` (+ `release_notes/`, `release_notes_test/`)
- **Service helpers** (run on old Node — keep ES5): `plugin-http.cjs`, `phone-config.cjs`, `subtitle-font-upload.cjs`, `custom-poster-config.cjs`, `plugin-ca.pem`
- **Tests**: `test-*.mjs` / `test-*.cjs` harnesses — see [testing](testing.md)
