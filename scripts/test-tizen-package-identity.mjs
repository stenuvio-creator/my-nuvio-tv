import assert from "node:assert/strict";
import { symlinkSync, rmSync, mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  appName,
  defaultTizenAppId,
  defaultTizenPackageId,
  buildConfigXml,
  isCliEntry
} from "./package-tizen.mjs";

test("fork identity constants keep the app distinct from the official one", () => {
  assert.equal(appName, "My Nuvio TV");
  assert.equal(defaultTizenPackageId, "MyNuvio001");
  assert.equal(defaultTizenAppId, "MyNuvio001.NuvioTV");
  // Tizen package ids are exactly 10 alphanumeric characters, starting with a letter.
  assert.match(defaultTizenPackageId, /^[A-Za-z][A-Za-z0-9]{9}$/);
});

test("config.xml renders the fork identity", () => {
  const xml = buildConfigXml({
    appId: defaultTizenAppId,
    packageId: defaultTizenPackageId,
    version: "1.7.1",
    includeEngineFsService: true,
    includePluginService: true,
    selfUpdate: true
  });
  assert.ok(xml.includes('package="MyNuvio001"'), "package id missing");
  // The widget id must differ from the official app's "https://nuvio.tv",
  // or some Tizen tooling could treat the fork as a replacement of it.
  assert.ok(xml.includes('id="https://nuvio.tv/MyNuvio001"'), "widget id not distinct");
  assert.ok(xml.includes('id="MyNuvio001.NuvioTV"'), "application id missing");
  assert.ok(xml.includes("<name>My Nuvio TV</name>"), "launcher name missing");
  assert.ok(xml.includes("MyNuvio001.EngineFsService"), "EngineFS service id not derived");
  assert.ok(xml.includes("MyNuvio001.PluginService"), "Plugin service id not derived");
});

test("CLI entry detection survives symlinked script paths", () => {
  const moduleUrl = new URL("./package-tizen.mjs", import.meta.url);
  const modulePath = fileURLToPath(moduleUrl);
  assert.equal(isCliEntry(modulePath, moduleUrl), true);
  assert.equal(isCliEntry(null, moduleUrl), false);
  assert.equal(isCliEntry(path.join(os.tmpdir(), "not-package-tizen.mjs"), moduleUrl), false);

  // A symlinked argv[1] must still resolve to the module, or the packager
  // silently does nothing in checkouts under a symlinked path.
  const dir = mkdtempSync(path.join(os.tmpdir(), "nuvio-identity-test-"));
  try {
    const link = path.join(dir, "package-tizen.mjs");
    symlinkSync(modulePath, link);
    assert.equal(isCliEntry(link, moduleUrl), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
