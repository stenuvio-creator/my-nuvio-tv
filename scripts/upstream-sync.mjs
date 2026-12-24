// Upstream release sync helpers: pick the newest upstream tag that is not yet
// merged into the fork's main, and restore the fork's version fields
// (package.json, appinfo.json, package-lock.json) after a sync merge (upstream
// bumps "version" with every release).
//
// Upstream tags live in their own ref namespace (refs/upstream-tags/*, fetched
// with `git fetch upstream '+refs/tags/*:refs/upstream-tags/*'`) so they never
// collide with the fork's own release tags.

import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Strict `v?MAJOR.MINOR.PATCH`: names like "nightly", "v0.1.0-rc1" or "0.2"
// are not release version tags and are ignored.
const VERSION_TAG = /^v?(\d+)\.(\d+)\.(\d+)$/;

function compareVersions(a, b) {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

export function newestUnmergedTag(tagNames, isMerged) {
  const candidates = [];
  for (const name of tagNames) {
    const match = VERSION_TAG.exec(name);
    if (match) {
      candidates.push({
        name,
        version: [Number(match[1]), Number(match[2]), Number(match[3])]
      });
    }
  }
  candidates.sort((a, b) => compareVersions(b.version, a.version));
  const hit = candidates.find((candidate) => !isMerged(candidate.name));
  return hit ? hit.name : null;
}

export function restoreForkVersion(packageJsonText, forkVersion) {
  const withManifestVersion = packageJsonText.replace(
    /^(\s*"version"\s*:\s*")[^"]*(")/m,
    (_line, before, after) => `${before}${forkVersion}${after}`
  );
  // package-lock.json carries a second copy of the manifest version under
  // packages.""; npm writes it as the first "version" key of that entry, and
  // every dependency's own "version" key must stay untouched.
  return withManifestVersion.replace(
    /(""\s*:\s*\{[^{}]*?"version"\s*:\s*")[^"]*(")/,
    (_entry, before, after) => `${before}${forkVersion}${after}`
  );
}

function git(args) {
  const result = spawnSync("git", args, { encoding: "utf8" });
  if (result.error) throw result.error;
  return result;
}

function isAncestor(ref, target) {
  const result = git(["merge-base", "--is-ancestor", ref, target]);
  if (result.status === 0) return true;
  if (result.status === 1) return false;
  throw new Error(`git merge-base --is-ancestor ${ref} ${target} failed:\n${result.stderr}`);
}

function detect() {
  const listing = git(["for-each-ref", "refs/upstream-tags", "--format=%(refname)"]);
  if (listing.status !== 0) {
    throw new Error(`git for-each-ref refs/upstream-tags failed:\n${listing.stderr}`);
  }
  const tagNames = listing.stdout
    .split("\n")
    .filter(Boolean)
    .map((line) => line.replace(/^refs\/upstream-tags\//, ""));
  const tag = newestUnmergedTag(tagNames, (name) =>
    isAncestor(`refs/upstream-tags/${name}`, "main")
  );
  // Print the tag to sync, or nothing at all when there is nothing new.
  if (tag !== null) console.log(tag);
}

function restoreVersion(args) {
  const options = { file: "package.json" };
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--version" && args[i + 1] !== undefined) {
      options.version = args[i + 1];
      i += 1;
    } else if (args[i] === "--file" && args[i + 1] !== undefined) {
      options.file = args[i + 1];
      i += 1;
    } else {
      throw new Error(`restore-version: unexpected argument ${args[i]}`);
    }
  }
  if (options.version === undefined) {
    throw new Error("restore-version: --version <v> is required");
  }
  const text = readFileSync(options.file, "utf8");
  writeFileSync(options.file, restoreForkVersion(text, options.version), "utf8");
}

function main(args) {
  const [command, ...rest] = args;
  if (command === "detect") {
    detect();
  } else if (command === "restore-version") {
    restoreVersion(rest);
  } else {
    throw new Error(
      `usage: node scripts/upstream-sync.mjs detect | restore-version --version <v> [--file package.json]`
    );
  }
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
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
