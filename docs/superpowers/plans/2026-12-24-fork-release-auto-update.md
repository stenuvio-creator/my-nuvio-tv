# Fork Release Auto-Update Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fork builds (`stenuvio-creator/my-nuvio-tv`) update themselves from the fork's own GitHub Releases, and carry a distinct Tizen identity (`MyNuvio001`, "My Nuvio TV") so they install alongside the official `NuvioTV001` app.

**Architecture:** One small ESM module (`js/core/update/releaseSource.js`) owns the release-source strings; every updater consumer — `appUpdateService.js`, the Vega updater, the webOS companion installer — reads from it or is pinned to it by a consistency test. Tizen packaging defaults and the release workflow carry the new identity, coupled by tests so they cannot drift.

**Tech Stack:** ES modules (app + Vega), CommonJS (webOS companion service), Node 24 + `node:test`, GitHub Actions, `scripts/package-tizen.mjs` (esbuild + JSZip).

**Spec:** `docs/superpowers/specs/2026-12-24-fork-release-auto-update-design.md`

## Global Constraints

- Release source is exactly `RELEASES_REPO = "stenuvio-creator/my-nuvio-tv"` — the only place that string lives in updater code is `js/core/update/releaseSource.js` (plus the webOS CJS mirror that the consistency test pins to it).
- Tizen identity: launcher name `My Nuvio TV`, package id `MyNuvio001` (exactly 10 chars, `[A-Za-z][A-Za-z0-9]{9}`), application id `MyNuvio001.NuvioTV`.
- Release asset names stay as they are: `NuvioTV-Tizen-<tag>.wgt`, `NuvioTV-Tizen-<tag>.wgt.json`, `NuvioTV-webOS-<tag>.ipk`, `NuvioTV-Vega-armv7-<tag>.vpkg`.
- Every new test file must be registered in `package.json` `"test"` (the first `node --test` list). Vega tests are registered in `.github/workflows/vega.yml`, not in `package.json`.
- Never push to or rewrite metadata of `NuvioMedia` repos; `WEBOS_REPO` and `REPO_DISPATCH_TOKEN` stay unset on the fork.
- Service ports stay 2710/2711 — the two apps are used one at a time (design decision; no port work).
- Commits are small, explain why, and end with `Co-Authored-By: Claude Code <noreply@anthropic.com>`. No `git push` without the human partner asking.

## Review Focus

These are the failure modes the spec implies that no single task's tests fully cover, most likely first. Each is pinned to the test named in its line.

1. **A repointed string is missed in some update path** — the TV then silently never sees fork releases (worst case: it keeps following upstream). Pinned by `scripts/test-release-source-consistency.mjs` (Task 3): no `NuvioMedia/NuvioTVSmart` in `js/core/update/`, `vega/update/`, or `services/webos/src/appUpdateInstaller.js`, and no literal release URLs left in `vega/update/`.
2. **`defaultTizenPackageId` drifts from the release workflow glob** — CI fails only when releasing ("Expected Tizen package was not created"). Pinned by `scripts/test-release-workflow-tizen-glob.mjs` (Task 5).
3. **Identity regression in `config.xml`** — a fork build with the official id silently replaces the official app and its data on install. Pinned by `scripts/test-tizen-package-identity.mjs` (Task 4) rendering the real `buildConfigXml`.
4. **webOS self-update rejects (or wrongly accepts) download URLs** — the fork's IPKs never install on LG, or a foreign URL is trusted. Pinned by `scripts/test-webos-app-updater.mjs` (Task 3): fork URL accepted, upstream URL rejected.
5. **Vega bootstrap/store source drift** — bootstrap fetches one repo while `store.js` validates against another, so every Vega update fails with "Use Nuvio TV Installer". Pinned by the guard's "no literal URLs in `vega/update/`" check (Task 3) plus `vega/src/update.test.mjs` URL-building fixtures (Task 2).

---

### Task 1: Central release source and app updater rewiring

**Files:**

- Create: `js/core/update/releaseSource.js`
- Create: `js/core/update/releaseSource.test.mjs`
- Modify: `js/core/update/appUpdateService.js` (lines 3, 68, 86, 127, 134)
- Modify: `js/core/update/tizenSelfUpdate.test.mjs` (fixtures at ~102, ~111)
- Modify: `scripts/release-build-poller.mjs:11` (default repo literal)
- Modify: `package.json` (register `js/core/update/releaseSource.test.mjs` in `"test"`)

**Interfaces:**

- Consumes: nothing from earlier tasks.
- Produces `js/core/update/releaseSource.js` with exactly:
  - `export const RELEASES_REPO = "stenuvio-creator/my-nuvio-tv"`
  - `export const RELEASE_DOWNLOAD_BASE = "https://github.com/stenuvio-creator/my-nuvio-tv/releases/download/"`
  - `export function latestReleaseApiUrl()` → `"https://api.github.com/repos/stenuvio-creator/my-nuvio-tv/releases/latest"`
  - `export function releaseDownloadBase(tag)` → `RELEASE_DOWNLOAD_BASE + tag + "/"`
  - `export function isReleaseDownloadUrl(url)` → `String(url || "").startsWith(RELEASE_DOWNLOAD_BASE)`

- [ ] **Step 1: Write the failing test** `js/core/update/releaseSource.test.mjs` (node:test, `import test from "node:test"; import assert from "node:assert/strict";`):
  - `RELEASES_REPO === "stenuvio-creator/my-nuvio-tv"`
  - `RELEASE_DOWNLOAD_BASE === "https://github.com/stenuvio-creator/my-nuvio-tv/releases/download/"`
  - `latestReleaseApiUrl() === "https://api.github.com/repos/stenuvio-creator/my-nuvio-tv/releases/latest"`
  - `releaseDownloadBase("1.7.1") === "https://github.com/stenuvio-creator/my-nuvio-tv/releases/download/1.7.1/"`
  - `isReleaseDownloadUrl("https://github.com/stenuvio-creator/my-nuvio-tv/releases/download/1.7.1/NuvioTV-Tizen-1.7.1.wgt") === true`
  - `isReleaseDownloadUrl("https://github.com/NuvioMedia/NuvioTVSmart/releases/download/1.7.1/x.wgt") === false`

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test js/core/update/releaseSource.test.mjs`
Expected: FAIL — cannot find module `releaseSource.js`.

- [ ] **Step 3: Implement `js/core/update/releaseSource.js`** with the five exports above (the strings are the whole content).

- [ ] **Step 4: Rewire `js/core/update/appUpdateService.js`** — import the five exports and replace:
  - line 3 `LATEST_RELEASE_URL` → `latestReleaseApiUrl()` (drop the constant, call the function at the fetch site; or keep `const LATEST_RELEASE_URL = latestReleaseApiUrl();`)
  - `parseTizenPackage` line 86 `const base = ...` → `const base = releaseDownloadBase(tag);`
  - `hasVegaPackage` line 127 URL → `releaseDownloadBase(tag) + name`
  - `parseWebosPackage` line 68 `!/^https:\/\/github\.com\/NuvioMedia\//i.test(url)` → `!isReleaseDownloadUrl(url)`
  - `parseTizenPackage` line 134 download URL → `releaseDownloadBase(tag) + name`
    Keep all other validation semantics (digest, size limits, exact name matching) unchanged.

- [ ] **Step 5: Update fixtures and the poller default**
  - `js/core/update/tizenSelfUpdate.test.mjs` (~102, ~111): replace the hardcoded `NuvioMedia` base with `releaseDownloadBase("1.7.1")` imported from `releaseSource.js`.
  - `scripts/release-build-poller.mjs:11`: default becomes `process.env.RELEASE_POLL_REPO || RELEASES_REPO` with `import { RELEASES_REPO } from "../js/core/update/releaseSource.js";`.
  - Run `node --test js/core/update/*.test.mjs` and fix any remaining fixture that must satisfy a repointed validator: rule — fixtures whose URLs flow through `parseWebosPackage`/`parseTizenPackage`/`isReleaseDownloadUrl` must use `releaseDownloadBase(...)`; objects that bypass validation stay as they are.

- [ ] **Step 6: Run tests to verify they pass**

Run: `node --test js/core/update/releaseSource.test.mjs js/core/update/tizenSelfUpdate.test.mjs js/core/update/tizenSelfUpdateBehavior.test.mjs js/core/update/webosSelfUpdate.test.mjs js/core/update/webosDirectInstaller.test.mjs js/core/update/homebrewUpdateInstaller.test.mjs`
Expected: all PASS.

- [ ] **Step 7: Register the new test** in `package.json` `"test"` first `node --test` list (next to the other `js/core/update/*.test.mjs` entries).

- [ ] **Step 8: Commit**

```bash
git add js/core/update/releaseSource.js js/core/update/releaseSource.test.mjs js/core/update/appUpdateService.js js/core/update/tizenSelfUpdate.test.mjs scripts/release-build-poller.mjs package.json
git commit -m "feat(update): read releases from this fork instead of upstream

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 2: Vega updater source

**Files:**

- Modify: `vega/update/store.js:4` (`REPO` literal)
- Modify: `vega/update/bootstrap.js` (inline API URL at ~line 101)
- Modify: `vega/src/update.test.mjs`, `vega/src/vegaUpdateLoader.test.mjs` (NuvioMedia fixtures)

**Interfaces:**

- Consumes: Task 1's `releaseSource.js` exports (`RELEASE_DOWNLOAD_BASE`, `latestReleaseApiUrl`, `releaseDownloadBase`) imported as `../../js/core/update/releaseSource.js` — the Vega build already imports `js/core/update/appUpdateService.js` this way.
- Produces: nothing new; `packageFor(release, shell)` keeps its signature.

- [ ] **Step 1: Update the test fixtures first** in `vega/src/update.test.mjs` and `vega/src/vegaUpdateLoader.test.mjs`: any fixture URL or expected URL built from `NuvioMedia/NuvioTVSmart` becomes the fork equivalent via `releaseDownloadBase(tag)` / `RELEASE_DOWNLOAD_BASE`. Also add one assertion in `vega/src/update.test.mjs` that `packageFor` returns an asset URL starting with `RELEASE_DOWNLOAD_BASE`.

- [ ] **Step 2: Run them to verify they fail**

Run: `node --test vega/src/update.test.mjs vega/src/vegaUpdateLoader.test.mjs`
Expected: FAIL on the new-source URLs.

- [ ] **Step 3: Rewire the two modules**
  - `vega/update/store.js`: `const REPO = RELEASE_DOWNLOAD_BASE;` (import from `../../js/core/update/releaseSource.js`).
  - `vega/update/bootstrap.js` (~101): fetch `latestReleaseApiUrl()` instead of the inline API URL string.

- [ ] **Step 4: Run the Vega suite**

Run: `node --test vega/src/update.test.mjs vega/src/vegaUpdateLoader.test.mjs vega/companion/*.test.mjs js/core/p2p/vegaTorrentService.test.mjs`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add vega/update/store.js vega/update/bootstrap.js vega/src/update.test.mjs vega/src/vegaUpdateLoader.test.mjs
git commit -m "feat(vega): resolve update assets from this fork's releases

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 3: webOS installer validator and cross-surface consistency guard

**Files:**

- Modify: `services/webos/src/appUpdateInstaller.js` (`isValidReleaseUrl` pathname regex, ~line 38)
- Modify: `scripts/test-webos-app-updater.mjs:16` (`RELEASE_URL` fixture)
- Create: `scripts/test-release-source-consistency.mjs`
- Modify: `package.json` (register the new test)

**Interfaces:**

- Consumes: Task 1's `RELEASES_REPO`, `RELEASE_DOWNLOAD_BASE` (imported in the test).
- Produces: `scripts/test-release-source-consistency.mjs` — the repo-wide guard other tasks rely on at review time.

- [ ] **Step 1: Write the failing guard test** `scripts/test-release-source-consistency.mjs` (node:test):
  - Read `js/core/update/*.js` (non-test), `vega/update/*.js` and `services/webos/src/appUpdateInstaller.js` from disk; assert **none** contains `NuvioMedia/NuvioTVSmart`.
  - Assert `vega/update/store.js` and `vega/update/bootstrap.js` contain **no** literal `https://api.github.com` and no literal `releases/download` (they must use `releaseSource.js`).
  - With `createRequire`, load nothing from the service — just read its source: assert it contains `` `/${owner}/${repo}/releases/download/` `` where `owner/repo` comes from the imported `RELEASES_REPO` split on `/`, and that the same source has no `NuvioMedia/NuvioTVSmart`.
  - Assert `scripts/test-webos-app-updater.mjs`'s source text contains `RELEASE_DOWNLOAD_BASE`'s value (import it from `releaseSource.js` and check `source.includes(RELEASE_DOWNLOAD_BASE)`), so the fixture cannot drift back.

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test scripts/test-release-source-consistency.mjs`
Expected: FAIL — `NuvioMedia/NuvioTVSmart` still present in the three areas.

- [ ] **Step 3: Repoint the webOS validator** — in `services/webos/src/appUpdateInstaller.js`, `isValidReleaseUrl`'s pathname regex becomes `/^\/stenuvio-creator\/my-nuvio-tv\/releases\/download\/[A-Za-z0-9._~-]+\/[A-Za-z0-9._~-]+\.ipk$/`, with a comment above it: `// Keep in sync with js/core/update/releaseSource.js (pinned by scripts/test-release-source-consistency.mjs).` The service is CommonJS running on old Node — it must NOT import the ESM module; the mirror plus the guard test is the sync mechanism.

- [ ] **Step 4: Update `scripts/test-webos-app-updater.mjs`** — `RELEASE_URL` becomes the fork URL (`.../stenuvio-creator/my-nuvio-tv/releases/download/1.6.2/NuvioTV-webOS-1.6.2.ipk`), and add one negative assertion: the old upstream URL is rejected by the install command path.

- [ ] **Step 5: Run tests to verify they pass**

Run: `node --test scripts/test-release-source-consistency.mjs scripts/test-webos-app-updater.mjs js/core/update/webosSelfUpdate.test.mjs js/core/update/webosDirectInstaller.test.mjs js/core/update/homebrewUpdateInstaller.test.mjs`
Expected: all PASS.

- [ ] **Step 6: Register the guard test** in `package.json` `"test"` first list, next to `scripts/test-webos-app-updater.mjs`.

- [ ] **Step 7: Commit**

```bash
git add services/webos/src/appUpdateInstaller.js scripts/test-webos-app-updater.mjs scripts/test-release-source-consistency.mjs package.json
git commit -m "fix(webos): accept this fork's release URLs in the self-installer

The service mirrors releaseSource.js because it is CommonJS on old Node;
the consistency test pins the mirror.

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 4: Tizen identity defaults

**Files:**

- Modify: `scripts/package-tizen.mjs` (lines 26-28 constants; add `export` to `appName`, `defaultTizenPackageId`, `defaultTizenAppId`, `buildConfigXml`)
- Create: `scripts/test-tizen-package-identity.mjs`
- Modify: `package.json` (register the new test)

**Interfaces:**

- Consumes: nothing from earlier tasks.
- Produces: exported `appName = "My Nuvio TV"`, `defaultTizenPackageId = "MyNuvio001"`, `defaultTizenAppId = "MyNuvio001.NuvioTV"`, and `buildConfigXml(options)` (existing function at ~line 96, signature `{ appId, packageId, version, includeEngineFsService, includePluginService, selfUpdate, serviceMetadataXml }` → config.xml string). Task 5's test imports `defaultTizenPackageId`.

- [ ] **Step 1: Write the failing test** `scripts/test-tizen-package-identity.mjs`:
  - Import `appName`, `defaultTizenPackageId`, `defaultTizenAppId`, `buildConfigXml` from `./package-tizen.mjs`.
  - Assert `appName === "My Nuvio TV"`, `defaultTizenPackageId === "MyNuvio001"`, `defaultTizenAppId === "MyNuvio001.NuvioTV"`.
  - Assert `defaultTizenPackageId` matches `/^[A-Za-z][A-Za-z0-9]{9}$/` (Tizen's 10-char package id rule).
  - Render `buildConfigXml({ appId: defaultTizenAppId, packageId: defaultTizenPackageId, version: "1.7.1", includeEngineFsService: true, includePluginService: true, selfUpdate: true })` and assert the output contains `package="MyNuvio001"`, `id="MyNuvio001.NuvioTV"`, `<name>My Nuvio TV</name>`, `<title>My Nuvio TV</title>`, `MyNuvio001.EngineFsService`, `MyNuvio001.PluginService`.

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test scripts/test-tizen-package-identity.mjs`
Expected: FAIL (constants have the old values; `buildConfigXml` is not exported).

- [ ] **Step 3: Change the constants and export** — `appName = "My Nuvio TV"`, `defaultTizenPackageId = "MyNuvio001"`, `defaultTizenAppId = "MyNuvio001.NuvioTV"`, add `export` to those three consts and to `function buildConfigXml`. Nothing else in the repo hardcodes `NuvioTV001` (verified: only `res/values-fr/strings.xml` cosmetic text and a test mock in `scripts/test-p2p-default-trackers.mjs`, which stays).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test scripts/test-tizen-package-identity.mjs`
Expected: PASS.

- [ ] **Step 5: Register the test** in `package.json` `"test"` first list.

- [ ] **Step 6: Build the real package and inspect it**

Run: `npm run package:tizen`
Expected: creates `MyNuvio001_<version>.wgt` in the repo root.
Then: `unzip -p MyNuvio001_*.wgt config.xml` shows `package="MyNuvio001"`, `id="MyNuvio001.NuvioTV"`, `<name>My Nuvio TV</name>`, and `unzip -l MyNuvio001_*.wgt` lists `update.json` and `update-loader.js`.
(Delete the built WGT afterwards; it is a build artifact.)

- [ ] **Step 7: Commit**

```bash
git add scripts/package-tizen.mjs scripts/test-tizen-package-identity.mjs package.json
git commit -m "feat(tizen): give the fork build its own app identity

MyNuvio001 / "My Nuvio TV" installs next to the official NuvioTV001
app instead of replacing it and its data.

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 5: Release workflow identity and metadata

**Files:**

- Modify: `.github/workflows/release-platform-artifacts.yml` (Tizen glob at ~line 212; `webosbrew/apps.json` rewrite at ~line 150)
- Create: `scripts/test-release-workflow-tizen-glob.mjs`
- Modify: `package.json` (register the new test)

**Interfaces:**

- Consumes: Task 4's exported `defaultTizenPackageId` from `scripts/package-tizen.mjs`.
- Produces: nothing new.

- [ ] **Step 1: Write the failing test** `scripts/test-release-workflow-tizen-glob.mjs`:
  - Read `.github/workflows/release-platform-artifacts.yml` as text and import `defaultTizenPackageId` from `./package-tizen.mjs`.
  - Assert `workflow.includes("set -- " + defaultTizenPackageId + "_*.wgt")`.
  - Assert it still contains `TARGET_FILE="NuvioTV-Tizen-${TAG_NAME}.wgt"` and `unzip -p "$PACKAGE_NAME" update.json > "$PACKAGE_NAME.json"` (the sidecar the updater downloads).
  - Assert the `webosbrew/apps.json` rewrite uses `process.env.GITHUB_REPOSITORY` and contains **no** `NuvioMedia/NuvioTVSmart`.
  - Assert `workflow.includes("vars.WEBOS_REPO != ''")` (the metadata job stays gated off on the fork).

- [ ] **Step 2: Run it to verify it fails**

Run: `node --test scripts/test-release-workflow-tizen-glob.mjs`
Expected: FAIL on the glob, the ipkUrl and the repo-string assertions.

- [ ] **Step 3: Edit the workflow**
  - `set -- NuvioTV001_*.wgt` → `set -- MyNuvio001_*.wgt`.
  - In the `node -e` metadata rewrite: `'https://github.com/NuvioMedia/NuvioTVSmart/releases/download/'` → `'https://github.com/' + process.env.GITHUB_REPOSITORY + '/releases/download/'`.
  - Change nothing else — artifact target names, the sidecar upload, the `WEBOS_REPO` condition and the installer-attach job stay as they are.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test scripts/test-release-workflow-tizen-glob.mjs`
Expected: PASS.

- [ ] **Step 5: Register the test** in `package.json` `"test"` first list.

- [ ] **Step 6: Commit**

```bash
git add .github/workflows/release-platform-artifacts.yml scripts/test-release-workflow-tizen-glob.mjs package.json
git commit -m "ci(release): package and label the fork's Tizen build

The glob follows defaultTizenPackageId so a future id change breaks a
test, not a release.

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 6: Full test run, release bootstrap and on-TV acceptance (manual)

Acceptance for the spec's goal 4, plus registering one orphaned test. Steps 2-6 need the human partner (fork secrets, the TV, Nuvio TV Installer). Do not push or publish without them.

- [ ] **Step 1: Full local verification**

Run: `npm test`
Expected: the whole suite passes, including the four new/updated test files.
Also run: `node --test vega/src/*.test.mjs vega/companion/*.test.mjs js/core/p2p/vegaTorrentService.test.mjs`
Expected: PASS.

- [ ] **Step 2: Register and run the services-lifecycle test**

`scripts/test-tizen-services-onexit-lifecycle.mjs` (node:test — asserts the Tizen services export `onExit` and reset EngineFS state when the app exits) exists but is registered in **no** suite. Add it to `package.json` `"test"` first `node --test` list and run `node --test scripts/test-tizen-services-onexit-lifecycle.mjs` — expected PASS. This is the evidence for the design's side-by-side decision (services die with the app; the two apps use one at a time).

```bash
git add package.json
git commit -m "test(tizen): run the services on-exit lifecycle check in the suite

It guards the one-app-at-a-time assumption behind side-by-side installs.

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

- [ ] **Step 3: Fork secrets (human partner)** — in the fork's GitHub settings, add the `NUVIO_LOCAL_PROPERTIES` secret (contents of a valid `local.properties`). Confirm `WEBOS_REPO` and `REPO_DISPATCH_TOKEN` are **not** set.

- [ ] **Step 4: Bootstrap release** — with the human partner's go-ahead: raise `version` in `package.json` to `1.7.1`, commit, push to `main`. `release.yml` creates the release and `release-platform-artifacts.yml` attaches the assets. Verify with `gh release view 1.7.1 --json assets`: `NuvioTV-Tizen-1.7.1.wgt`, `NuvioTV-Tizen-1.7.1.wgt.json`, `NuvioTV-webOS-1.7.1.ipk`, `NuvioTV-Vega-armv7-1.7.1.vpkg` are present.

- [ ] **Step 5: Manual install once (human partner with Nuvio TV Installer)** — download `NuvioTV-Tizen-1.7.1.wgt`, install it via the Installer's local-package path. Verify on the TV: launcher shows **My Nuvio TV** next to the official **Nuvio**, and _Settings → About_ shows 1.7.1.

- [ ] **Step 6: Auto-update acceptance** — raise `version` to `1.7.2`, push to `main`, wait for the release. On the TV (no PC): open **My Nuvio TV** → the update banner appears → _Settings → About → Check for updates_ shows 1.7.2 → let it download and restart. Verify About shows 1.7.2 and the update note appears. Then verify the side-by-side rule in practice: fully close the official **Nuvio** (don't just switch away), start **My Nuvio TV**, and check that torrent/P2P playback still works — the shared service ports make a lingering service of the other app the one realistic failure.

- [ ] **Step 7: Record the outcome** — if anything failed, fix before calling this done; the spec's acceptance is "a published release strictly newer than the installed build is applied on the TV by itself".
