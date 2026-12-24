import test from "node:test";
import assert from "node:assert/strict";

import { newestUnmergedTag, restoreForkVersion } from "./upstream-sync.mjs";

test("orders tags numerically, not as strings", () => {
  // "1.10.0" beats "1.9.0" even though "1.9.0" sorts later as a string.
  assert.equal(
    newestUnmergedTag(["1.9.0", "1.10.0"], () => false),
    "1.10.0"
  );
});

test("skips tags already merged into main", () => {
  const isMerged = (name) => name === "1.8.1";
  assert.equal(newestUnmergedTag(["1.8.1", "1.8.0", "1.7.0"], isMerged), "1.8.0");
});

test("ignores non-version tag names", () => {
  // "nightly" and pre-release names are not version tags; "v0.1.0" is.
  assert.equal(
    newestUnmergedTag(["nightly", "v0.1.0-rc1", "v0.1.0"], () => false),
    "v0.1.0"
  );
});

test("returns null when nothing new remains", () => {
  assert.equal(
    newestUnmergedTag(["1.8.1", "v0.1.0"], () => true),
    null
  );
  assert.equal(
    newestUnmergedTag([], () => false),
    null
  );
  assert.equal(
    newestUnmergedTag(["nightly", "v0.1.0-rc1"], () => false),
    null
  );
});

test("restoreForkVersion keeps the fork version in both package-lock version keys", () => {
  // package-lock.json carries the manifest version twice (root and
  // packages.""); every dependency's own "version" key must stay untouched
  // and the rest of the file must stay byte-identical.
  const before = [
    "{",
    '  "name": "nuvio-tv-smart",',
    '  "version": "1.8.1",',
    '  "lockfileVersion": 3,',
    '  "requires": true,',
    '  "packages": {',
    '    "": {',
    '      "name": "nuvio-tv-smart",',
    '      "version": "1.8.1",',
    '      "dependencies": {',
    '        "jszip": "3.10.1"',
    "      }",
    "    },",
    '    "node_modules/jszip": {',
    '      "version": "3.10.1",',
    '      "resolved": "https://registry.npmjs.org/jszip/-/jszip-3.10.1.tgz"',
    "    }",
    "  }",
    "}",
    ""
  ].join("\n");
  const after = restoreForkVersion(before, "1.7.1");
  const beforeLines = before.split("\n");
  const afterLines = after.split("\n");
  assert.equal(afterLines.length, beforeLines.length);
  assert.equal(
    afterLines[2],
    '  "version": "1.7.1",',
    "the root version key keeps the fork version"
  );
  assert.equal(
    afterLines[8],
    '      "version": "1.7.1",',
    'the packages."" version key keeps the fork version'
  );
  afterLines.forEach((line, index) => {
    if (index === 2 || index === 8) return;
    // Every other line — including the dependency's own version key — is
    // byte-identical.
    assert.equal(line, beforeLines[index]);
  });
});

test("restoreForkVersion keeps the fork version after an upstream bump", () => {
  const before = [
    "{",
    '  "name": "nuvio-tv",',
    '  "version": "1.8.1",',
    '  "description": "Nuvio TV client",',
    '  "scripts": {',
    '    "test": "node --test"',
    "  },",
    '  "dependencies": {',
    '    "jszip": "3.10.1"',
    "  }",
    "}",
    ""
  ].join("\n");
  const after = restoreForkVersion(before, "1.7.1");
  const beforeLines = before.split("\n");
  const afterLines = after.split("\n");
  assert.equal(afterLines.length, beforeLines.length);
  afterLines.forEach((line, index) => {
    if (index === 2) {
      assert.equal(line, '  "version": "1.7.1",');
    } else {
      // Every other line stays byte-identical.
      assert.equal(line, beforeLines[index]);
    }
  });
});
