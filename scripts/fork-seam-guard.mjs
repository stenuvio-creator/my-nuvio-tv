// Fork seam guard: reports upstream-owned files the fork touches outside the
// declared seam surface (scripts/fork-seams.json), so upstream merges stay
// clean and fork drift is caught at review time instead of sync time.
//
// The declared surface is a reviewed baseline: every known fork touch
// (seam modules and their call sites, the fork update channel, identity
// scripts, droppable bug fixes) is listed with a reason. New fork behavior
// belongs in fork-owned files, which this guard never reports — only edits
// to files that exist upstream must be declared.
//
// CLI: node scripts/fork-seam-guard.mjs <upstreamRef>
//   Diffs that ref's tree against the worktree and exits 1 when any
//   upstream-owned file outside the declared surface changed.
//   Upstream tags live in refs/upstream-tags/* (see scripts/upstream-sync.mjs).

import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const baselinePath = path.join(__dirname, "fork-seams.json");

// Pure classifier: a changed file violates when it is upstream-owned and
// outside the declared seams. Fork-owned new files (not in upstreamFiles)
// never violate. Returns the violating paths, sorted for stable output.
export function classifyForkTouches({ changedFiles, upstreamFiles, seams } = {}) {
  const upstream = upstreamFiles instanceof Set ? upstreamFiles : new Set(upstreamFiles || []);
  const declared = seams instanceof Set ? seams : new Set(seams || []);
  const violations = [];
  for (const file of changedFiles || []) {
    if (!upstream.has(file)) continue;
    if (declared.has(file)) continue;
    violations.push(file);
  }
  return [...new Set(violations)].sort();
}

function loadDeclaredSeams(file = baselinePath) {
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const entries = Array.isArray(raw?.seams) ? raw.seams : null;
  if (!entries || entries.some((entry) => typeof entry?.path !== "string" || !entry?.reason)) {
    throw new Error(`${file} must look like { "seams": [ { "path": ..., "reason": ... } ] }`);
  }
  return new Set(entries.map((entry) => entry.path));
}

function gitLines(args) {
  const result = spawnSync("git", args, { encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${result.stderr.trim()}`);
  }
  return result.stdout.split("\n").filter(Boolean);
}

function run(argv) {
  const [upstreamRef] = argv;
  if (!upstreamRef || argv.length !== 1) {
    throw new Error("usage: node scripts/fork-seam-guard.mjs <upstreamRef>");
  }
  const seams = loadDeclaredSeams();
  // `git diff <ref>` (no second ref) compares the ref's tree against the
  // worktree, so uncommitted fork edits count too. --no-renames: a rename
  // lists only the destination path otherwise and hides the upstream-owned
  // source, so both sides of a rename must appear.
  const changedFiles = gitLines(["diff", "--name-only", "--no-renames", upstreamRef]);
  const upstreamFiles = new Set(gitLines(["ls-tree", "-r", "--name-only", upstreamRef]));
  const violations = classifyForkTouches({ changedFiles, upstreamFiles, seams });
  if (violations.length) {
    console.log(
      `fork-seam-guard: ${violations.length} violation(s) against ${upstreamRef} — ` +
        "upstream-owned files touched outside the declared fork surface:"
    );
    for (const file of violations) {
      console.log(`  ${file}`);
    }
    console.log(
      "Move fork behavior into fork-owned files, or declare the touch with a reason in " +
        "scripts/fork-seams.json (docs/fork-code-conventions.md)."
    );
    return 1;
  }
  console.log(
    `fork-seam-guard: OK — ${changedFiles.length} changed file(s) against ${upstreamRef}, ` +
      "no out-of-seam touches of upstream files."
  );
  return 0;
}

// Only run the CLI as a script; tests import the module's pieces.
function isCliEntry(argv1, moduleUrl) {
  if (!argv1) return false;
  try {
    return realpathSync(argv1) === realpathSync(fileURLToPath(moduleUrl));
  } catch {
    return false;
  }
}

if (isCliEntry(process.argv[1], import.meta.url)) {
  try {
    process.exit(run(process.argv.slice(2)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
