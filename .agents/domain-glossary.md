# Domain glossary

Product vocabulary as it appears in code. Where things live: [codebase-map](codebase-map.md); design: [architecture](architecture.md).

## Terms

**Addon** — Stremio-compatible remote package (`/manifest.json`) installed by URL; supplies catalog/meta/stream/subtitle endpoints. Defaults: Cinemeta, OpenSubtitles. `js/data/repository/addonRepository.js`, `js/core/addons/homeCatalogs.js`.

**Ambient mode** — Idle screensaver: Ken Burns motion over backdrop slides with optional trailer playback; disabled on player/auth routes. `js/ui/ambient/`.

**Binge group** — Provider-variant key (`local-plugin-{scraperId}|{tokens}`) that lets next-episode auto-play reuse the same provider variant. `js/core/streams/pluginBingeGroup.js`, remembered via `streamResumeIdentity.js`.

**Catalog** — Browsable row/page of title metas from an addon; cached up to 96 pages with a 15-minute TTL. `js/data/repository/catalogRepository.js`; home ordering `js/core/addons/homeCatalogs.js`.

**ClearKey** — EME ClearKey DRM license path for protected streams. `js/core/player/clearKeyEme.js`, `js/core/streams/clearKeys.js`.

**Collections** — User-curated title groups. `js/core/collections/`; the menu editor can toggle collections rows per page.

**Continue watching** — Resume rows driven by watch progress, merged across sources. `js/data/repository/watchProgressRepository.js`; preferences `js/data/local/continueWatchingPreferences.js`.

**Debrid** — Premium link-caching services: **TorBox**, **Premiumize**, **Real-Debrid** (`js/core/debrid/debridProviders.js`), each with capabilities (client resolve, torrent-cache check/resolve, cloud library) and device-code/API-key auth (`debridDeviceAuthService.js`). Resolve/prepare/present: `directDebridResolver.js`, `directDebridStreamPreparer.js`, `directDebridStreamPresentation(+Helpers)-*.js`. TorBox cache-name matching: `torboxCacheAliases.js`.

**EngineFS** — Local torrent/P2P streaming service bundled into the TV packages (webOS resolver `js/core/p2p/webosEngineFsResolver.js`, Tizen `js/platform/tizen/tizenEngineFsService.js`, Vega `vegaTorrentService.js`). Trackers: `js/core/p2p/defaultTorrentTrackers.js`. No external torrent server is used.

**Library** — Tracked/saved titles. `js/data/repository/libraryRepository.js`, `savedLibraryRepository.js`, debrid `cloudLibraryRepository.js`; badges `js/core/tracking/libraryBadgeIndex.js`.

**Media server** — Emby/Jellyfin as playback and library source. `js/data/mediaserver/`.

**Metadata providers** — TMDB is the primary enricher (`js/core/tmdb/`); addon metas via `js/data/repository/metaRepository.js`; IMDb episode ratings `imdbEpisodeRatingsRepository.js`; chapters `matroskaChapters.js` / `mp4Chapters.js`.

**Mode gate (stream auto-play)** — `streamAutoPlayMode` guard (MANUAL / FIRST_STREAM / REGEX_MATCH) in `js/ui/screens/stream/streamScreenMethods-05-maybe-auto-resume-stream.js` + `js/core/streams/streamAutoPlaySelector.js`; MANUAL returns early.

**Plugin** — User-installed sandboxed JS scraper running under quotas and provider priority (QuickJS-wasm runtime). Distinct from addons: `js/core/player/pluginManager.js`, `pluginRuntime.js`, `pluginWorker.js`, `pluginPolicy.js`, `pluginSecurity.js`; state `js/data/local/pluginStore.js`. Auto-play can target `INSTALLED_ADDONS_ONLY` vs `ENABLED_PLUGINS_ONLY` (`streamAutoPlaySelector.js`).

**Profiles** — Per-account profiles with PIN lock, avatar and per-profile stores. `js/core/profile/profileManager.js`, `profileSelectionScreen.js`, `js/data/local/profileScopedStore.js`.

**Skip intro** — Chapter-based skip intervals. `js/core/player/skipIntroRepository.js`, `chapterSkipIntervals.js`.

**Stream** — A playable source for a title: torrent/usenet/debrid/addon link. **Stream resolution** has two senses: (1) parsing a video resolution (1080p...) from stream fields (`js/core/debrid/streamResolution.js`); (2) resolving a playable URL from a link — `js/data/repository/streamRepository.js` fans out searches across addons, plugins, debrid and usenet.

**Stream badges** — User-defined name/regex tags with colors applied to stream rows. `js/core/streams/streamBadgeRules.js`, per-profile sync.

**Subtitles** — External (addon/OpenSubtitles: `subtitleRepository.js`, `openSubtitlesHash.js`) vs embedded (Matroska/MP4 tracks: `embeddedTrackSupport.js`, `matroskaTrackMetadata.js`); ASS rendering `assRenderer.js` / `assSubtitle*.js`; bitmap VobSub/PGS `bitmapSubtitleDecoder.js`; auto-sync `subtitleAutoSync*.js`.

**Tracking services** — Trakt, Simkl, MDBList: auth (`traktAuthService.js`, `simklAuthService.js`, `mdbListAccount.js`), scrobble (`*ScrobbleService.js` + shared `trackingScrobbleService.js`), sync, calendars, watched state (`watchedItemsRepository.js`, `js/core/tracking/`), rewatch (`simklRewatchMode.js`).

**Watch party** — Synchronized group playback with 6-char room codes; member statuses mirror the Android app. `js/core/party/`; party streams are flagged `partyShared` and excluded from auto-selection.

**Watch progress** — Per-item resume state merged from Trakt/Simkl/MDBList/cloud/local sources (`watchProgressRepository.js`, `js/domain/model/watchProgress.js`, `watchProgressStore.js`), profile-scoped sync (`js/core/profile/watchProgressSyncService.js`).

## Module boundaries

| Module                | Owns                                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `js/core/streams/`    | Pure stream presentation/selection: ranking, ordering, badges, binge groups, resume identity, link reuse, ClearKeys                         |
| `js/core/debrid/`     | Debrid-provider integration: auth, cache checks, file selection, URL resolve/prepare, label formatting                                      |
| `js/data/repository/` | Data-access/orchestration: aggregates searches (`streamRepository.js`) and hosts catalog/meta/tracking/subtitle/watch-progress repositories |

## Fork-local stream history

This working copy is a fork. Recent local history around streams includes a "TorBox auto-play rule" (auto-picking the first TorBox-routed stream under 30 GB on Play) that was **reverted at HEAD** — the stock auto-play settings (mode gate above) are the supported path. Do not re-introduce it casually; if asked about it, see commits `f708cb2d..83d02453`.
