# Upstream Auto-Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** New upstream release tags land in the fork automatically behind a build+test gate, and fork code is restructured so those merges stay conflict-light.

**Architecture:** A catch-up merge to the newest upstream tag (done by hand once, under a pinned per-file resolution policy) proves the flow; a weekly GitHub workflow then repeats it with `GITHUB_TOKEN` only — clean+green merges land on `main`, anything else becomes a PR carrying the gate output. Fork behavior moves behind thin seam modules and a CI guard keeps future fork edits inside declared seams.

**Tech Stack:** Node 22+ ESM scripts with `node:test`, GitHub Actions, plain git merge; the app itself untouched at runtime level (no overlay, legacy TV engines stay supported).

**Spec:** `docs/superpowers/specs/2026-12-24-upstream-auto-sync-design.md`

## Global Constraints

- Never push to, or rewrite metadata of, `NuvioMedia` repositories.
- Never land a merge on `main` with unresolved conflicts or red tests; the gate is `npm run build` + `npm test`.
- Sync merges must never change `version` in `package.json` (resolution rule: keep the fork's value).
- No runtime overlay/plugin layer; all code must run on Tizen 3 / Chromium 47 and webOS 3 / Chromium 38.
- Never reformat upstream-owned files (no prettier over files the fork does not own).
- `GITHUB_TOKEN` only: no PAT, no GitHub App credential, no `secrets.*` in the sync workflow.
- Release-notes scripts stay untouched (human's call).
- The seam guard is a standalone check, deliberately NOT part of `npm test`.
- New test files must be added to the explicit file list of `package.json`'s `test` script.
- `git push` and PR creation happen only with the user's explicit go-ahead at execution time (AGENTS.md).
- Every task ends with its listed tests green and `npm run build` passing; Task 2 additionally runs the full `npm test`.

## Review Focus

1. **A sync merge silently drops fork behavior** (menu pages, menu editor entry, settings row). Pinned by the fork behavior pin tests (Task 1, migrated in Task 6) which Task 2's merge must keep green.
2. **A sync push triggers a fork release** by changing `package.json`'s `version`. Pinned by `restoreForkVersion` tests (Task 3) and the workflow contract test asserting restore runs before every push (Task 4).
3. **Tag detection picks the wrong tag** — fork's own release tags live in the same namespace as upstream's, upstream also has a `v0.1.0`, and `1.10.0` must sort after `1.9.0`. Pinned by `newestUnmergedTag` tests (Task 3).
4. **The guard retroactively blocks syncs** or flags fork-owned new files as violations. Pinned by guard fixtures: known touches in the baseline pass, new out-of-seam touches fail, fork-owned new files pass (Task 7).
5. **A sync PR looks fine by silence** — `GITHUB_TOKEN` PRs get no GitHub CI runs, so the gate must run inline and its verdict must land in the PR body. Pinned by the workflow contract test (Task 4).

---

### Task 1: Fork behavior pin tests

**Files:**

- Create: `scripts/test-fork-behavior-pins.mjs`
- Modify: `package.json` (register the test in the `test` script list)

**Interfaces:**

- Consumes: nothing (reads source files as text).
- Produces: `scripts/test-fork-behavior-pins.mjs` — the pin suite kept green by every later task. Its assertions migrate to seam modules in Task 6 (same file, same test names).

These pins record the fork's user-visible surfaces so no merge can drop them unnoticed. They pass on today's code by definition; their failure mode is "a resolution dropped a fork feature".

- [ ] **Step 1: Write the pin test**

```js
// scripts/test-fork-behavior-pins.mjs — node:test, reads files as text
test("router keeps the fork routes", ...)      // router.js contains "menuEditor" and `menu: HomeScreen`
test("settings keeps the Custom menus entry", ...) // settingsLayoutMarkup.js contains "layout:menuEditor";
                                                   // settingsLayoutActions.js contains `set("layout:menuEditor"`
test("sidebar menu store is wired", ...)       // js/data/local/sidebarMenuStore.js exists and exports SIDEBAR_BASE_ACTIONS
```

- [ ] **Step 2: Run it to verify it passes on current code**

Run: `node --test scripts/test-fork-behavior-pins.mjs`
Expected: PASS (3 tests). If a pin fails now, the pin names are wrong — fix the pin, not the app.

- [ ] **Step 3: Register the file in `package.json`'s `test` script**

Add `scripts/test-fork-behavior-pins.mjs` to the explicit file list (same batch as `scripts/test-release-source-consistency.mjs`).

- [ ] **Step 4: Run that batch to verify the wiring**

Run: `node --test scripts/test-fork-behavior-pins.mjs scripts/test-release-source-consistency.mjs`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add scripts/test-fork-behavior-pins.mjs package.json
git commit -m "test(fork): pin the fork's user-visible surfaces before the upstream sync"
```

---

### Task 2: Catch-up merge to the newest upstream tag

**Files:**

- Modify: (merge of `refs/upstream-tags/<tag>` — expected conflict set for 1.8.1: `js/ui/navigation/router.js`, `js/ui/screens/settings/settingsLayoutMarkup.js`, `js/ui/screens/home/homeScreenMethods-04-get-hero-focus-delay.js`, `js/ui/screens/home/homeScreenMethods-20-mount.js`, `js/ui/screens/home/homeScreenMethods-21-load-data.js`, `js/ui/screens/home/homeScreenHelpers-13-continue-watching-stream-params.js`, `package.json`, `scripts/test-webos-dev-mode-renewal.mjs`, `services/webos/src/playbackBuffer.js`)
- Create: none (the resolution report goes in the PR body)

**Interfaces:**

- Consumes: Task 1's pins (must stay green).
- Produces: branch `sync/upstream-<tag>` with merge commit `sync: upstream <tag>`, gate green, and a resolution report listing every re-applied or dropped fork delta.

Resolution policy (from the spec, human-approved): fork features are preserved and re-applied onto upstream's new structure; fork fixes to bugs upstream has since fixed its own way are dropped. Never "resolve" by taking one side wholesale when both sides changed intent.

- [ ] **Step 1: Create the namespace and the branch**

```bash
git fetch upstream '+refs/tags/*:refs/upstream-tags/*'
git checkout -b sync/upstream-1.8.1 main   # or the newest tag found at execution time
```

- [ ] **Step 2: Merge the tag and expect conflicts**

```bash
git merge --no-ff refs/upstream-tags/1.8.1 -m "sync: upstream 1.8.1"
```

Expected: CONFLICT in the files listed above (if a newer tag is merged, resolve whatever conflicts appear by the same rules).

- [ ] **Step 3: Resolve `package.json` — version rule + union of tests**

Keep the fork's `"version"` value exactly as it is on `main`. For `scripts.test`, keep every test file referenced by either side (upstream's list order, fork-only entries appended near their topic).

- [ ] **Step 4: Resolve the route/settings conflicts — fork features preserved**

- `js/ui/navigation/router.js`: keep the `MenuEditorScreen` import, the `menu: HomeScreen` entry (with its comment) and the `menuEditor: MenuEditorScreen` entry; take upstream's structure around them.
- `js/ui/screens/settings/settingsLayoutMarkup.js`: keep the `SidebarMenuStore` import, the `menuCount` line and the `layout:menuEditor` action row; take upstream's surrounding markup.
- `js/ui/screens/settings/settingsLayoutActions.js` (if conflicting): keep the `layout:menuEditor` action.

- [ ] **Step 5: Resolve the home-screen conflicts — re-apply fork intent on upstream's new structure**

- `homeScreenMethods-04`: upstream rewrote this region (new "stable Home gate", changed `scheduleInitialHomeLoadTimeout` signature). Re-apply the fork's intent — every check that guards `Router.getCurrent() !== "home"` must also allow the `menu` route — onto the new code. Do not resurrect deleted upstream blocks.
- `homeScreenMethods-20` / `homeScreenMethods-21`: keep the menu-id cache invalidation, the flat-menu `layoutMode = "grid"` rule and the `menu`-route token guards.
- `homeScreenHelpers-13`: keep the fork's row-title behavior (addon name in the row title, `rowKind !== "flat"` guard, empty `rowSubtitle`).

- [ ] **Step 6: Resolve the fork-fix conflicts — superseded fixes are dropped**

- `services/webos/src/playbackBuffer.js` and `scripts/test-webos-dev-mode-renewal.mjs`: if upstream's version fixes the same problem the fork fixed (un-stalled buffer probes, no fixed sleeps), take upstream's and note the drop in the report; otherwise re-apply the fork fix minimally on upstream's code.

- [ ] **Step 7: Run the gate**

```bash
npm run build && npm test
```

Expected: build OK, 0 failures. Any failure: fix under the same policy (fork behavior preserved; if upstream broke a fork test legitimately, adapt the test to the merged behavior and note it in the report). Task 1's pins must be green.

- [ ] **Step 8: Write the resolution report and commit**

Report (PR body): one line per decision — file, kept/re-applied/dropped, one-sentence why. Then:

```bash
git commit    # complete the merge
```

- [ ] **Step 9: Hand to the human — do NOT push without their go-ahead**

Present the report and ask for approval to push `sync/upstream-1.8.1` and open the PR (AGENTS.md: no push without explicit request). After their review and approval, merge to `main` per the design's PR path. The next fork release stays blocked until the human has reviewed.

---

### Task 3: Upstream sync script (detect + version restore)

**Files:**

- Create: `scripts/upstream-sync.mjs`
- Create: `scripts/test-upstream-sync.mjs`
- Modify: `package.json` (register the test)

**Interfaces:**

- Consumes: nothing.
- Produces:
  - `newestUnmergedTag(tagNames: string[], isMerged: (name: string) => boolean): string | null` — numeric semver ordering over `v?MAJOR.MINOR.PATCH` names; ignores non-version names; returns the newest not-yet-merged, else `null`.
  - `restoreForkVersion(packageJsonText: string, forkVersion: string): string` — returns `packageJsonText` with only the `"version"` field value replaced by `forkVersion`.
  - CLI: `node scripts/upstream-sync.mjs detect` (prints the tag to sync or empty; wires `git for-each-ref refs/upstream-tags` + `git merge-base --is-ancestor`), `node scripts/upstream-sync.mjs restore-version --version <v> [--file package.json]`.

- [ ] **Step 1: Write the failing tests**

```js
test("orders tags numerically, not as strings", ...)     // "1.10.0" beats "1.9.0"
test("skips tags already merged into main", ...)         // isMerged => true excluded
test("ignores non-version tag names", ...)               // "nightly", "v0.1.0-rc1" ignored; "v0.1.0" valid
test("returns null when nothing new remains", ...)
test("restoreForkVersion keeps the fork version after an upstream bump", ...) // input text has "version": "1.8.1", fork "1.7.1" -> output "1.7.1", all other lines byte-identical
```

- [ ] **Step 2: Run to verify they fail**

Run: `node --test scripts/test-upstream-sync.mjs`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `scripts/upstream-sync.mjs`**

Signatures as in Interfaces; semver compare component-wise numeric. `restoreForkVersion` replaces only the value of the top-level `"version"` field (regex on that one line), never touching anything else.

- [ ] **Step 4: Run to verify they pass**

Run: `node --test scripts/test-upstream-sync.mjs`
Expected: PASS (5 tests)

- [ ] **Step 5: Register in `package.json`'s `test` script and commit**

```bash
git add scripts/upstream-sync.mjs scripts/test-upstream-sync.mjs package.json
git commit -m "feat(sync): upstream tag detection and fork-version restore helpers"
```

---

### Task 4: Sync workflow

**Files:**

- Create: `.github/workflows/sync-upstream.yml`
- Create: `scripts/test-upstream-sync-workflow.mjs`
- Modify: `package.json` (register the test)

**Interfaces:**

- Consumes: Task 3's CLI (`detect`, `restore-version`).
- Produces: `.github/workflows/sync-upstream.yml` — schedule (weekly) + `workflow_dispatch`; the only credential is the default `GITHUB_TOKEN` (`permissions: contents: write, pull-requests: write`).

Workflow behavior (the script of the play, for the YAML to encode):

1. Checkout with full history; `git fetch upstream '+refs/tags/*:refs/upstream-tags/*'`.
2. `node scripts/upstream-sync.mjs detect` → no output means "nothing to sync", stop.
3. Branch `sync/upstream-<tag>`; `git merge --no-ff refs/upstream-tags/<tag> -m "sync: upstream <tag>"`.
4. On conflict: `git add -A && git commit` (conflict markers committed), push the branch, open a PR whose body lists the conflicting files and says the builder resolves them under the resolution policy. `main` untouched.
5. On clean merge: `node scripts/upstream-sync.mjs restore-version --version <the version from main>`, then `npm run build && npm test`.
6. Green: push the merge to `main`. Red: push the branch, open a PR whose body contains the failing output.

- [ ] **Step 1: Write the failing contract test**

```js
test("sync workflow is weekly and manual", ...)       // includes "schedule:" and "workflow_dispatch"
test("sync workflow uses no extra credentials", ...)  // no "secrets." token references beyond defaults
test("sync workflow restores the fork version before pushing", ...) // "restore-version" appears before the push step
test("sync workflow gates with build and tests", ...) // includes "npm run build" and "npm test"
test("sync workflow mirrors the gate into failure PRs", ...) // PR-creation step references the captured output; "pull-requests: write"
test("sync workflow never pushes conflicted trees to main", ...) // conflict path commits markers and skips the main push
```

- [ ] **Step 2: Run to verify it fails**

Run: `node --test scripts/test-upstream-sync-workflow.mjs`
Expected: FAIL — workflow file does not exist.

- [ ] **Step 3: Write `.github/workflows/sync-upstream.yml`**

`cron: "0 6 * * 1"` (Monday 06:00 UTC) + `workflow_dispatch`. Encode the play above in `run:` steps; use `gh pr create` with `$GITHUB_TOKEN` in env for PRs. Keep every step legible — the workflow is the automation the design promised.

- [ ] **Step 4: Run to verify it passes**

Run: `node --test scripts/test-upstream-sync-workflow.mjs`
Expected: PASS (6 tests)

- [ ] **Step 5: Register in `package.json` and commit**

```bash
git add .github/workflows/sync-upstream.yml scripts/test-upstream-sync-workflow.mjs package.json
git commit -m "ci(sync): weekly gated merge of upstream releases, PR fallback on conflicts"
```

Note for the handoff message: the repo setting _Allow GitHub Actions to create and approve pull requests_ must be enabled on GitHub (human action, one-time).

---

### Task 5: Settings seam — fork rows registry

**Files:**

- Create: `js/ui/screens/settings/settingsForkRows.js`
- Create: `js/ui/screens/settings/settingsForkRows.test.mjs`
- Modify: `js/ui/screens/settings/settingsLayoutMarkup.js` (fork's row block becomes one call)
- Modify: `js/ui/screens/settings/settingsLayoutActions.js` (fork's action line becomes one call)
- Modify: `package.json` (register the test)

**Interfaces:**

- Consumes: nothing new.
- Produces:
  - `settingsForkLayoutRowsHtml(renderActionRow: (row: object) => string, ctx: { menuCount: number }): string` — the HTML of every fork row in the layout section (today: the `layout:menuEditor` "Custom menus" row).
  - `registerSettingsForkActions(actionMap: Map<string, Function>, router: { navigate: (route: string) => void }): void` — registers `layout:menuEditor` → `router.navigate("menuEditor")`.

- [ ] **Step 1: Write the failing tests**

```js
test("renders the Custom menus row with the live count", ...)   // html contains focusKey "layout:menuEditor" and String(menuCount)
test("registers the menu editor action", ...)                  // actionMap gets "layout:menuEditor"; invoking it calls router.navigate("menuEditor")
```

- [ ] **Step 2: Run to verify they fail**

Run: `node --test js/ui/screens/settings/settingsForkRows.test.mjs`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `settingsForkRows.js` and shrink the call sites**

Move the fork's row markup and action registration into the fork module. In the two upstream files each fork edit collapses to a single call line (`settingsForkLayoutRowsHtml(...)` / `registerSettingsForkActions(...)`). No other changes to those files; no formatting changes.

- [ ] **Step 4: Run to verify they pass, plus the settings-adjacent suites**

Run: `node --test js/ui/screens/settings/settingsForkRows.test.mjs scripts/test-fork-behavior-pins.mjs`
Expected: PASS (pins still green — `layout:menuEditor` still present)

- [ ] **Step 5: Register in `package.json` and commit**

```bash
git add js/ui/screens/settings/ package.json
git commit -m "refactor(settings): move fork rows behind a seam registry to shrink merge conflicts"
```

---

### Task 6: Router and home seams — fork mode helpers

**Files:**

- Create: `js/ui/navigation/forkRoutes.js`
- Create: `js/ui/screens/home/homeForkMenuMode.js`
- Create: `js/ui/navigation/forkRoutes.test.mjs`
- Create: `js/ui/screens/home/homeForkMenuMode.test.mjs`
- Modify: `js/ui/navigation/router.js` (routes object gains one spread line; fork imports removed)
- Modify: `js/ui/screens/home/homeScreenMethods-04-get-hero-focus-delay.js`, `homeScreenMethods-20-mount.js`, `homeScreenMethods-21-load-data.js`, `homeScreenMethods-23-render.js`, `homeScreenHelpers-13-continue-watching-stream-params.js` (fork conditionals become helper calls)
- Modify: `scripts/test-fork-behavior-pins.mjs` (migrate assertions to the seam modules)
- Modify: `package.json` (register the tests)

**Interfaces:**

- Consumes: Task 5's pattern (fork module + one-line call sites).
- Produces:
  - `forkRouteEntries(homeScreen: object): Record<string, object>` → `{ menu: homeScreen, menuEditor: MenuEditorScreen }` (menu pages reuse Home; comment preserved here).
  - `isHomeLikeRoute(route: string): boolean` → true for `"home"` and `"menu"`.
  - `getForkRouteAlias(): "home" | "menu"` → `"menu"` when a custom menu page is active (wraps `getActiveMenuId`).
  - `resetHomeForMenuChange(screen: object): void` — the cache invalidation the fork does on menu-id change.
  - `isFlatMenuLayout(menuId: string): boolean` — flat menu pages render through the grid pipeline.

- [ ] **Step 1: Write the failing tests**

```js
test("fork routes map menu pages to Home and the editor to its screen", ...) // forkRouteEntries(HOME) => { menu: HOME, menuEditor: with mount fn }
test("home-like routes cover home and menu", ...)                            // isHomeLikeRoute("menu") true; ("catalogSeeAll") false
test("route alias follows the active menu", ...)                             // getForkRouteAlias() "menu" with active id, "home" without
test("menu change resets home caches", ...)                                  // resetHomeForMenuChange(fakeScreen) clears hasLoadedOnce and savedFocusStates
test("flat menu layout is grid", ...)                                        // isFlatMenuLayout true for a flat menu, false otherwise (stub store)
```

- [ ] **Step 2: Run to verify they fail**

Run: `node --test js/ui/navigation/forkRoutes.test.mjs js/ui/screens/home/homeForkMenuMode.test.mjs`
Expected: FAIL — modules do not exist.

- [ ] **Step 3: Implement the two fork modules and shrink the call sites**

Each upstream file's fork edit collapses to helper calls (`isHomeLikeRoute(...)`, `getForkRouteAlias()`, one `resetHomeForMenuChange(this)` line, `isFlatMenuLayout(...)`); `router.js` keeps one `...forkRouteEntries(HomeScreen)` spread where the fork entries were. Upstream code around the calls is untouched.

- [ ] **Step 4: Migrate the pin test to the seam modules**

Same test names in `scripts/test-fork-behavior-pins.mjs`; assert `forkRouteEntries` contains `menu`/`menuEditor` and `settingsForkRows`' output contains `layout:menuEditor` (Task 5's module), instead of grepping upstream files.

- [ ] **Step 5: Run the pins, the new tests and the home-adjacent suites**

Run: `node --test scripts/test-fork-behavior-pins.mjs js/ui/navigation/forkRoutes.test.mjs js/ui/screens/home/homeForkMenuMode.test.mjs js/ui/screens/home/homeHoldMenuCurrentScreen.test.mjs`
Expected: PASS

- [ ] **Step 6: Register tests in `package.json`, run `npm run build`, commit**

```bash
git add js/ui/navigation/ js/ui/screens/home/ scripts/test-fork-behavior-pins.mjs package.json
git commit -m "refactor(fork): move route and menu-mode deltas behind fork seams"
```

---

### Task 7: Seam guard, baseline and conventions

**Files:**

- Create: `scripts/fork-seams.json`
- Create: `scripts/fork-seam-guard.mjs`
- Create: `scripts/test-fork-seam-guard.mjs`
- Create: `docs/fork-code-conventions.md`
- Create: `.github/workflows/fork-seam-guard.yml`
- Modify: `AGENT.md` (one pointer line to the conventions doc)
- Modify: `package.json` (register the test)

**Interfaces:**

- Consumes: nothing new.
- Produces:
  - `classifyForkTouches({ changedFiles: string[], upstreamFiles: Set<string>, seams: Set<string> }): string[]` — returns violating paths (changed, upstream-owned, outside seams). Fork-owned new files never violate.
  - CLI: `node scripts/fork-seam-guard.mjs <upstreamRef>` — diff that ref's tree against the worktree, print violations, exit 1 when any.
  - `scripts/fork-seams.json` — `{ "seams": [ { "path": ..., "reason": ... } ] }`, seeded from the fork's known touches (update channel `js/core/update/*`, release/identity scripts, the seam modules from Tasks 5-6, webOS service fixes) — a reviewed baseline.

- [ ] **Step 1: Write the failing tests**

```js
test("touches inside declared seams pass", ...)
test("a new out-of-seam edit to an upstream file is a violation", ...)   // names the file in the result
test("fork-owned new files never violate", ...)                          // file not in upstreamFiles -> not reported
```

- [ ] **Step 2: Run to verify they fail**

Run: `node --test scripts/test-fork-seam-guard.mjs`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement the guard**

`classifyForkTouches` per Interfaces; CLI wires `git diff --name-only <upstreamRef>` against the worktree. The guard is a standalone script — do NOT add it to `npm test` (Global Constraints).

- [ ] **Step 4: Seed `fork-seams.json` with the baseline**

Run `git diff --name-only refs/upstream-tags/<last-synced>` once at execution and record every entry with a `reason` (update channel, identity, seam modules, webOS fixes).

- [ ] **Step 5: Write `.github/workflows/fork-seam-guard.yml`**

Runs on `pull_request` and `push` to `main`: checkout with full history, fetch upstream tags (same refspec as Task 4), run the guard against the last synced tag. Blocking on fork-originated runs; the sync workflow calls it inline for reporting only (add that inline step to `sync-upstream.yml`, non-fatal, output mirrored in PR bodies).

- [ ] **Step 6: Write `docs/fork-code-conventions.md`**

The five rules from the spec (new code in new files; additive minimal seams only; never reformat upstream files; features register themselves; fork fixes written to be droppable) with one concrete example each from Tasks 5-6. Add one pointer line in `AGENT.md`.

- [ ] **Step 7: Verify and commit**

```bash
node --test scripts/test-fork-seam-guard.mjs   # PASS (3 tests)
node scripts/fork-seam-guard.mjs refs/upstream-tags/1.8.1   # exit 0 with the seeded baseline
npm run build
git add scripts/fork-seams.json scripts/fork-seam-guard.mjs scripts/test-fork-seam-guard.mjs docs/fork-code-conventions.md .github/workflows/fork-seam-guard.yml AGENT.md package.json .github/workflows/sync-upstream.yml
git commit -m "feat(fork): seam guard and code conventions to keep upstream merges clean"
```
