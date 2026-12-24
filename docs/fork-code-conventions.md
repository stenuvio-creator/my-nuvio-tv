# Fork code conventions

How fork code is written in this repo so merges of new
`NuvioMedia/NuvioTVSmart` releases stay close to conflict-free. Upstream owns
its files; the fork owns its features and keeps them in fork-owned modules.
Review enforces these rules; the seam guard (see below) catches the rest at
CI time.

## The five rules

### 1. New fork behavior goes in new fork-owned files

A fork feature never starts its life inside an upstream file. It gets its own
module, and upstream files only learn that it exists through one named seam.

Example (Task 5): every fork settings row lives in
`js/ui/screens/settings/settingsForkRows.js`, a fork-owned module. The rows'
markup and actions are all there; upstream's settings files contain none of
it.

### 2. Upstream-owned files get additive, minimal, named-seam edits only

When an upstream file must learn about fork code, the edit is one import and
one clearly named seam call — nothing else in the file moves.

Example (Task 5): `js/ui/screens/settings/settingsLayoutMarkup.js` gained one
import and one interpolation row,
`${settingsForkLayoutRowsHtml(this.renderActionRow.bind(this))}`, and is
otherwise untouched.

### 3. Upstream-owned files are never reformatted

Not by hand, not by the formatter. A reformatted upstream file conflicts with
every upstream release that touches it, even when the fork changed nothing
real.

Example (Task 6): the fork route registry enters `js/ui/navigation/router.js`
as a single `...forkRouteEntries(HomeScreen),` spread — two lines added to the
file, no existing line reflowed. The same discipline shapes the sync
automation: merge commits are created with `git commit --no-verify` so merged
upstream blobs stay byte-identical (the prettier hook must not rewrite them).

### 4. A fork feature registers itself; it does not grow inline edits

One stable seam call per area, endless fork entries in fork-owned files.
Adding another fork feature must not mean another inline edit in an upstream
file.

Example (Task 6): fork screens register in
`js/ui/navigation/forkRoutes.js` (`forkRouteEntries(HomeScreen)`); a new fork
screen is one new entry in that registry, never another import in
`router.js`. The same pattern holds for settings rows
(`registerSettingsForkActions`) and Home menu rules
(`js/ui/screens/home/homeForkMenuMode.js`).

### 5. Fork fixes to upstream bugs are written to be droppable

Small, localized, commented — so they can be deleted the moment upstream fixes
the same bug its own way. Declaring the fix in `scripts/fork-seams.json` with
a "droppable" reason makes that contract explicit.

Example: the pinned-cursor fix in `services/webos/src/playbackBuffer.js` — one
commented block in `serveLocal`, listed in the seam baseline as
"pinned-cursor fix: ... droppable when upstream fixes it".

## The declared fork surface (and the guard that protects it)

- `scripts/fork-seams.json` is the reviewed baseline: every known fork touch
  of an upstream file (and every seam module) with a reason. It is reviewed
  like code — new entries are justified, stale entries are removed.
- `scripts/fork-seam-guard.mjs <upstreamRef>` reports upstream-owned files
  changed against that ref but missing from the baseline. Fork-owned new
  files are never reported. The guard is a standalone script and is
  deliberately **not** part of `npm test` (it would otherwise gate sync
  merges); its classifier tests do run in the suite.
- CI: `.github/workflows/fork-seam-guard.yml` is blocking on fork-originated
  changes (pull requests and pushes to `main`). The sync workflow runs the
  same script inline, report-only, and mirrors the output into sync PR bodies
  — a sync must never be stalled retroactively by the guard.

If the guard flags a file, either move the fork change into a fork-owned
module (preferred), or declare the touch in `scripts/fork-seams.json` with a
reason that says why it must live inline.
