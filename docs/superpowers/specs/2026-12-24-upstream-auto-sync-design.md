# Design: automatic upstream release sync and conflict-minimizing fork code

Date: 2026-12-24
Status: draft — builder check done and answers folded in; awaiting human approval

## Intent and why

The fork (`stenuvio-creator/my-nuvio-tv`) carries fork-only features (sidebar
menu editor, fork release/update channel, Tizen identity) on top of
`NuvioMedia/NuvioTVSmart`. It is currently 96 commits behind upstream (tags
1.8.0 and 1.8.1 unreleased into the fork; fork base is 1.7.0 + fork patches).

Falling behind is manual work today and gets worse with every release. The
goal is that **new upstream releases land in the fork automatically**, and
that **fork code is written so those merges stay mostly hands-off**.

## Goals

1. **Automatic sync of upstream releases.** When upstream publishes a new
   release tag, the fork merges it, runs the full gate (build + tests), and
   lands on `main` when green. When the merge conflicts or the gate fails,
   a PR is opened instead — never a broken `main`.
2. **One-time catch-up** to the newest upstream tag (currently 1.8.1),
   resolving today's 11-file conflict set, before automation takes over.
3. **Conflict-minimizing code structure.** Fork behavior lives in fork-owned
   modules; upstream-owned files are touched only through thin, named seams
   that stay stable as upstream evolves. Adding a fork feature must not grow
   the seam surface.
4. **A guard that keeps the budget low**: CI reports when fork commits touch
   upstream-owned files outside the declared seams, so silent drift is caught
   at review time, not at the next sync.
5. **The existing fork release flow keeps working** unchanged (version bump on
   `main` → release → on-TV self-update).

## Non-goals

- Syncing every upstream commit; only published release tags (with a
  periodic fallback sweep).
- Contributing to or touching `NuvioMedia` repositories in any way.
- Reworking fork feature UX or porting fork features upstream.
- webOS/Vega fork identity (out of scope, unchanged).

## Anti-goals

- Never push to, or rewrite metadata of, upstream repositories.
- Never land a merge on `main` with unresolved conflicts or red tests.
- Never introduce a runtime overlay/plugin layer: the app must keep running
  on Tizen 3 (Chromium 47) and webOS 3 (Chromium 38) with their startup and
  bundle budgets.
- Never reformat upstream-owned files wholesale (no prettier runs on files the
  fork does not own — they inflate every future diff).

## Constraints

- **Release trigger**: a push to `main` that changes `version` in
  `package.json` creates a fork release. Therefore **sync merges must never
  change the fork's `version` field** (in `package.json`, `appinfo.json` and
  `package-lock.json` — root and `packages.""`). Independent version
  numbering makes upstream's bumps conflict on those lines at every sync;
  the workflow resolves them mechanically (take upstream's file, restore the
  fork's version values — the documented resolution rule: keep the fork's
  value) instead of merging as no-ops.
  The fork keeps independent version numbers and bumps them deliberately.
  Two existing safeties reinforce this: the release workflow only fires when
  `version` actually changes, and pushes made with `GITHUB_TOKEN` do not
  trigger other workflows at all. The rule stays regardless — defense in
  depth if the push identity ever changes.
- `main` is not branch-protected; the sync workflow can push with
  `GITHUB_TOKEN`.
- The gate is the project's own: `npm run build` and `npm test` (883 tests).
- The fork's on-TV updater consumes the fork's GitHub release assets under
  exact names; sync must not disturb the release packaging workflows.
- Upstream publishes release tags (`1.8.0`, `1.8.1`, …). GitHub Actions cannot
  be triggered by another repository's releases, so sync detection is
  polling-based.

## Approaches considered

1. **Sync action + written rules only.** Cheap to ship, but today's 11-file
   conflict set stays and every future sync re-litigates the same spots.
2. **Sync action + one-time catch-up + thin seams + CI guard** (CHOSEN).
   The catch-up resolves the current drift once; seams and the guard keep the
   surface small afterwards; features in fork-owned files merge clean.
3. **Full overlay architecture** (every customization a runtime module).
   Rejected: the seam that installs each overlay is itself fork code inside
   upstream files, so textual conflicts shrink but do not vanish; semantic
   conflicts (two fixes for the same bug) remain regardless; and the runtime
   indirection taxes the legacy TV engines the app must support.

Approach 2 absorbs the part of 3 that pays: fork-side **registries** at the
few places where fork code would otherwise accumulate edits (settings rows,
sidebar items, routes) — one stable seam each, endless fork entries.

## Decisions

- **Trigger**: scheduled sweep (weekly) plus `workflow_dispatch`. The sweep
  finds the newest upstream tag not reachable from `main` and syncs it.
  Merging the newest tag integrates everything beneath it; missed sweeps
  collapse into the next one.
- **Autonomy** (chosen by the human): direct merge to `main` when the merge is
  clean and the gate is green; PR otherwise.
- **On failure**: branch `sync/upstream-<tag>` + PR. Textual conflicts are
  committed as conflict markers on that branch (the conflict set is small and
  reviewable in the GitHub editor); a clean merge with a red gate is pushed as
  a normal merge commit on the branch with the failing output in the PR body.
  `main` is never touched in either case. PRs are opened with `GITHUB_TOKEN`
  (human's call), so GitHub runs no separate CI on them: the sync workflow
  runs build, tests and the guard inline on the branch and mirrors the
  outcome into the PR body. This needs the repo setting _Allow GitHub
  Actions to create and approve pull requests_; no PAT or GitHub App
  credential is kept.
- **Conflict resolution** (human's call): the builder resolves every
  conflict — fork features are preserved and re-applied onto upstream's new
  structure; fork fixes to bugs upstream has since fixed its own way are
  dropped. Every re-applied or dropped delta is listed for review, and the
  resolved merge with a green gate is shown to the human before the next
  fork release ships to the TV.
- **Sync state**: derived from git (tags reachable from `main`); no marker
  files. Merge commit messages record the synced tag
  (`sync: upstream <tag>`).
- **Version rule**: the sync workflow restores the fork's `version` value if
  the merge changed it, so a sync push can never fire the release workflow.
- **Seams** (targeted registries, fork-owned modules):
  - `js/ui/screens/settings`: a fork module renders extra layout rows and
    registers their actions; upstream files keep at most one call-site row.
  - `router.js`: fork screens register through one fork-owned registration
    call instead of inline imports/entries.
  - Home screen menu reuse: the `menu` route behavior stays, but the
    per-file conditionals (`getActiveMenuId()` checks) move behind small
    fork-owned helpers so upstream rewrites of those files conflict less.
- **Conventions** (documented for future fork code, enforced by review + the
  guard):
  1. New fork behavior goes in new fork-owned files.
  2. Upstream-owned files get additive, minimal, named-seam edits only.
  3. No reformatting of upstream-owned files, ever.
  4. A fork feature registers itself; it does not grow inline edits.
  5. Fork fixes to upstream bugs are written so they can be dropped when
     upstream fixes the same bug (small, localized, commented).
- **Guard**: reports upstream-owned files touched outside declared seams.
  It is blocking on fork-originated changes — its own CI check on the
  pushes/PRs where fork code is written, i.e. review time, per goal 4 — and
  informational inside the sync workflow, whose gate stays build + tests
  only; its output is mirrored into sync PR bodies. The seam list lives in
  the repo (data file), starts from a reviewed baseline of the fork's known
  touches (update channel, Tizen identity, the seams below), and is
  reviewed like code. It must never retroactively stall syncs.
- **Release notes** (human's call): unchanged. Sync merges contribute their
  commits to the notes the way any history does today; no release-notes
  scripting is in scope.

## Milestones

1. Catch-up merge to the newest upstream tag (1.8.1 today; `git merge-tree`
   against that tag shows content conflicts in `router.js`,
   `settingsLayoutMarkup.js`, `homeScreenMethods-04`, `homeScreenMethods-20`,
   `homeScreenMethods-21`, `homeScreenHelpers-13`, `package.json`, plus
   `test-webos-dev-mode-renewal.mjs` and `playbackBuffer.js` in other
   conflict forms). Conflicts are resolved under the resolution policy, the
   gate goes green, and the resolved merge is reviewed by the human before
   the next fork release ships. This also validates the version rule on a
   real merge.
2. Sync workflow (sweep + dispatch, merge/PR behavior, version restore).
3. Seam extraction for the known hot files + seam list + guard check +
   conventions doc.

Milestone 1 is deliberately first: the automation is the same code path,
run by hand once.

## What's left to the builder

- Exact workflow YAML and the tag-detection command sequence.
- Conflict-marker PR mechanics (git plumbing) and PR labels.
- Shape of the seam modules and of the seam-list data file; which additional
  files (beyond the known hot set) deserve seams — decided from the catch-up
  merge's actual conflict list.
- Guard implementation details (standalone check — deliberately **not**
  inside `npm test`, or it would become part of the sync gate).
- Keeping upstream tags unambiguous: `origin` already carries upstream's
  bare-semver tags (`1.5.4`–`1.7.0`) in the same namespace as the fork's
  release tags (`1.7.1`); the sync tooling must tell synced upstream tags
  apart (distinct fetch refspec, prefix, or merge-base test).
- Cadence tuning (weekly default) and notification preferences on PR
  creation.
