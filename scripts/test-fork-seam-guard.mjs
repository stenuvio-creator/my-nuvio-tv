import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { classifyForkTouches } from "./fork-seam-guard.mjs";

test("touches inside declared seams pass", () => {
  const violations = classifyForkTouches({
    changedFiles: ["js/ui/navigation/router.js", "js/ui/screens/settings/settingsLayoutMarkup.js"],
    upstreamFiles: new Set([
      "js/ui/navigation/router.js",
      "js/ui/screens/settings/settingsLayoutMarkup.js"
    ]),
    seams: new Set(["js/ui/navigation/router.js", "js/ui/screens/settings/settingsLayoutMarkup.js"])
  });
  assert.deepEqual(violations, []);
});

test("a new out-of-seam edit to an upstream file is a violation", () => {
  const violations = classifyForkTouches({
    changedFiles: [
      "js/ui/navigation/router.js",
      "js/ui/screens/home/homeScreenMethods-21-load-data.js"
    ],
    upstreamFiles: new Set([
      "js/ui/navigation/router.js",
      "js/ui/screens/home/homeScreenMethods-21-load-data.js"
    ]),
    seams: new Set(["js/ui/navigation/router.js"])
  });
  // The result names the offending file.
  assert.deepEqual(violations, ["js/ui/screens/home/homeScreenMethods-21-load-data.js"]);
});

test("fork-owned new files never violate", () => {
  const violations = classifyForkTouches({
    changedFiles: [
      "js/ui/navigation/forkRoutes.js",
      "js/ui/screens/menuEditor/menuEditorScreen.js"
    ],
    upstreamFiles: new Set(["js/ui/navigation/router.js"]),
    seams: new Set()
  });
  // Files not in upstreamFiles are fork-owned: not reported even with no seams declared.
  assert.deepEqual(violations, []);
});

test("a rename of an upstream-owned file is reported, not hidden", () => {
  // `git diff --name-only` lists only the destination path for a rename and
  // hides the source, so the guard must ask git for both sides
  // (--no-renames) or a rename evades the upstream-owned check entirely.
  const dir = mkdtempSync(path.join(os.tmpdir(), "fork-seam-guard-rename-"));
  try {
    const git = (...args) => {
      const result = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
      assert.equal(result.status, 0, `git ${args.join(" ")} failed: ${result.stderr}`);
      return result.stdout;
    };
    git("init", "-q");
    git("config", "user.email", "test@example.com");
    git("config", "user.name", "Test");
    writeFileSync(path.join(dir, "upstreamOwnedFile.js"), "// upstream-owned\n");
    git("add", "upstreamOwnedFile.js");
    git("commit", "-q", "-m", "upstream state");
    const upstreamRef = git("rev-parse", "HEAD").trim();
    git("mv", "upstreamOwnedFile.js", "renamedAway.js");
    const run = spawnSync(
      "node",
      [fileURLToPath(new URL("./fork-seam-guard.mjs", import.meta.url)), upstreamRef],
      {
        cwd: dir,
        encoding: "utf8"
      }
    );
    assert.equal(run.status, 1, `the guard must flag the rename:\n${run.stdout}${run.stderr}`);
    assert.ok(
      run.stdout.includes("upstreamOwnedFile.js"),
      "the renamed-away upstream path must be reported"
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
