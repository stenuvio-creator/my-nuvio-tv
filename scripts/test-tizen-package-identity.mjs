import assert from "node:assert/strict";
import test from "node:test";

import {
  appName,
  defaultTizenAppId,
  defaultTizenPackageId,
  buildConfigXml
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
