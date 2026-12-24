# Design: fork release auto-update and side-by-side Tizen identity

Date: 2026-12-24
Status: draft — builder check done, awaiting human approval

## Intent and why

The fork (`stenuvio-creator/my-nuvio-tv`) builds a Tizen WGT that is installed
once on a Samsung TV in Developer Mode. Every later release of the fork must
install on the TV by itself, straight from the fork's GitHub Releases — no PC
reinstall.

On the TV the user also wants the official Nuvio TV app and the fork app
installed at the same time, to compare them. That forces the fork build to
have its own Tizen identity.

## Goals

1. **Update source = this repo.** The in-app updater on fork builds checks
   `stenuvio-creator/my-nuvio-tv` GitHub Releases only (chosen approach A:
   repoint the constants; no build-time configuration).
2. **Own Tizen identity.** Distinct package id, application id and launcher
   name so the fork app coexists with the official `NuvioTV001` app.
3. **CI produces what the updater consumes.** The fork's release pipeline
   builds the WGT (with the `update.json` manifest and the shell-2
   `update-loader.js` inside) and uploads it to the GitHub release under the
   exact names the updater matches.
4. **First release validates end to end**: CI → GitHub release → the TV
   downloads and applies the update with no PC involved.

## Non-goals

- **webOS and Vega identity stays as upstream.** On LG webOS, installing the
  fork IPK replaces the official app (same app id). Only Tizen gets a distinct
  identity now; extending it to webOS is a follow-up if wanted.
- **No changes to Nuvio TV Installer.** The Installer is how packages reach
  the TV: it signs the WGT with the certificate covering the TV's DUID and
  installs it in Developer Mode. The fork keeps using it exactly as upstream
  documents (local-package path) — for the bootstrap install and for
  shell-level changes (launcher name/icon, `update-loader.js`, service entry
  points). This design adds nothing to the Installer itself.
- **Rebranding** of README, website, translations.
- **Prerelease channels.** The updater ignores draft and prerelease GitHub
  releases (existing behavior).
- **Shared app data** between official and fork app: two apps mean two local
  stores (watch progress, settings). Accounts synced through the backend are
  of course shared.

## Anti-goals

- Never push to, or rewrite metadata of, upstream `NuvioMedia` repositories.
- Do not build a second update mechanism; the existing Tizen self-update flow
  is the product.
- Do not keep PC-based install automation (`sdb` scripts in CI) as a substitute
  for the on-TV updater.

## Constraints

- Tizen package id is exactly 10 alphanumeric characters starting with a
  letter (upstream: `NuvioTV001`). The application id is `<packageId>.<appName>`.
- The updater validates release assets strictly (`js/core/update/appUpdateService.js`):
  exact expected asset names, GitHub `sha256:` digest, size limits, and exact
  download-URL equality against the source repo; `parseWebosPackage` additionally
  regex-checks the URL prefix. Every one of those repo strings must move to the
  fork together. Full inventory (from the builder check):
  - `js/core/update/appUpdateService.js` lines 3, 68, 86, 127, 134
  - `vega/update/store.js:4` (download base)
  - `vega/update/bootstrap.js:101` (API URL, cross-checked against `packageFor`)
  - `services/webos/src/appUpdateInstaller.js` (~line 38, `isValidReleaseUrl`
    regex) — if only some move, webOS or Vega self-update on fork builds
    rejects every fork asset URL.
- The updater only accepts releases whose tag matches `v?\d+\.\d+\.\d+` and
  skips drafts/prereleases.
- Release CI needs the `NUVIO_LOCAL_PROPERTIES` secret on the fork (the runtime
  properties file; the workflows fail without it).
- Service ids (`<packageId>.EngineFsService`, `<packageId>.PluginService`) are
  derived from the package id at build time (`scripts/package-tizen.mjs:107-108`),
  and no runtime file hardcodes `NuvioTV001`, so identity changes propagate
  cleanly through packaging.
- Files that only a manual install can replace: `index.html`, `update-loader.js`,
  `config.xml`, `icon.png`, and the service entry points
  (`scripts/package-tizen.mjs:37-43`). Identity changes therefore only take
  effect on a full (re)install, never through a staged update.

## Approaches

**A — Repoint the release source constants to the fork (chosen).**
One centralized source of the repo string (new small module, e.g.
`js/core/update/releaseSource.js`) used by `appUpdateService.js` (API URL,
download base, URL validation) and `vega/update/store.js`. A handful of lines,
nothing to configure per build. Fits "when I release my repo" exactly.

**B — Release source configurable at build time** (env/`local.properties`).
Rejected: plumbing across build scripts, bundle and tests for a need that does
not exist — there is no second source to build for.

**C — Automate `sdb install` from a PC/CI instead.**
Rejected: it needs a PC on the same network every time, which is exactly what
the user wants to stop doing.

## Decisions

### Tizen identity (my call — cheap to change now, costly after first install)

| Thing                    | Official             | Fork build           |
| ------------------------ | -------------------- | -------------------- |
| Launcher name (`<name>`) | `Nuvio`              | `My Nuvio TV`        |
| Package id               | `NuvioTV001`         | `MyNuvio001`         |
| Application id           | `NuvioTV001.NuvioTV` | `MyNuvio001.NuvioTV` |

These become the **defaults** in `scripts/package-tizen.mjs` (the
`TIZEN_APP_ID` / `TIZEN_PACKAGE_ID` env overrides stay). Icon stays the same
for now; a fork-distinct icon is an optional follow-up.

### Side-by-side use (answered: one app at a time)

Both apps are used strictly one at a time: close one before starting the
other. The companion services of both apps bind the same fixed ports (EngineFS
2710, PluginService 2711), so concurrent use would silently break torrent/P2P
and plugins in one of them. Consequences for this work: a "close the other app
first" rollout note; part of the plan is verifying that services actually stop
when the app exits (and noting what a suspend/switch does); per-identity ports
remain a follow-up if simultaneous use is ever needed.

### Update source

Single constant `RELEASES_REPO = "stenuvio-creator/my-nuvio-tv"` (plus helpers
for the API URL, the download base and the URL-prefix check) in one module;
`appUpdateService.js` and `vega/update/store.js` consume it. Tests that assert
the old URLs move to the new source.

### Release artifacts

- Keep artifact names as they are: `NuvioTV-Tizen-<tag>.wgt` and the
  `update.json` sidecar `NuvioTV-Tizen-<tag>.wgt.json`, `NuvioTV-webOS-<tag>.ipk`,
  `NuvioTV-Vega-armv7-<tag>.vpkg`. The updater, the installer tooling and the
  workflows already agree on these; renaming buys nothing functional.
- In `.github/workflows/release-platform-artifacts.yml` only what must change:
  the local-package glob `NuvioTV001_*.wgt` → `MyNuvio001_*.wgt`, and the
  `webosbrew/apps.json` rewrite builds its `ipkUrl` from `GITHUB_REPOSITORY`
  instead of the hardcoded `NuvioMedia/NuvioTVSmart` (correct if the metadata
  job is ever enabled on the fork).

### webOS Homebrew metadata (my call, from the builder check)

The `update-webos-metadata` job only runs when `vars.WEBOS_REPO` is set, and
forks do not inherit repository variables, so on the fork the job is off by
default. **Keep it off**: leave `WEBOS_REPO` and `REPO_DISPATCH_TOKEN` unset
unless a fork-owned metadata repo exists one day. Never point `WEBOS_REPO` at
upstream's `NuvioMedia/NuvioTVWebOS` — every fork release would rewrite the
public Homebrew channel to fork IPKs (same webOS app id, so they would replace
the official app). The `ipkUrl` change above stays anyway as a one-line
correctness fix.

### Release procedure and acceptance

Unchanged `release.yml` flow: a push to `main` that raises `version` in
`package.json` creates the release and `release-platform-artifacts.yml` builds
and attaches the packages. Validation happens in two steps:

1. **Bootstrap (manual, once)**: install a build that contains the updater
   (the CI WGT of the first release, or a locally built one) under the
   `MyNuvio001` identity, with **Nuvio TV Installer's local-package path** —
   the CI WGT is unsigned, and the Installer signs it with the certificate
   covering the TV's DUID before installing.
2. **Auto-update (the real acceptance test)**: publish a release with a
   strictly higher version than the installed build; the TV must show the
   banner, download from the fork's release and apply the update at next
   start, with no PC involved. This needs a second release if the bootstrap
   was the first one.

## What's left to the builder

- Which tests assert the old repo strings/ids and how to update them.
- Wiring the centralized source module through both bundles (app and Vega) so
  neither can drift.
- Anything in the workflows that assumes the `NuvioTV001` id or the upstream
  repo beyond the lines named above.
