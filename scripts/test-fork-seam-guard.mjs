import assert from "node:assert/strict";
import test from "node:test";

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
