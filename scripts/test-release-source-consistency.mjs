import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

import { RELEASES_REPO, RELEASE_DOWNLOAD_BASE } from "../js/core/update/releaseSource.js";

const rootUrl = new URL("..", import.meta.url);

async function readSource(relativePath) {
  return readFile(new URL(relativePath, rootUrl), "utf8");
}

async function listSources(relativeDir) {
  const entries = await readdir(new URL(relativeDir, rootUrl), { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".js"))
    .map((entry) => `${relativeDir}/${entry.name}`);
}

test("updater code carries no upstream release source", async () => {
  const files = [
    ...(await listSources("js/core/update")),
    ...(await listSources("vega/update")),
    "services/webos/src/appUpdateInstaller.js"
  ];
  for (const file of files) {
    const source = await readSource(file);
    // Regex literals escape their slashes; normalize before matching.
    const normalized = source.split("\\/").join("/");
    assert.ok(
      !normalized.includes("NuvioMedia/NuvioTVSmart"),
      `${file} still points at NuvioMedia/NuvioTVSmart`
    );
  }
});

test("vega updater modules take release URLs from releaseSource only", async () => {
  for (const file of ["vega/update/store.js", "vega/update/bootstrap.js"]) {
    const source = await readSource(file);
    assert.ok(!source.includes("https://api.github.com"), `${file} hardcodes the GitHub API`);
    assert.ok(!source.includes("releases/download"), `${file} hardcodes a download URL`);
  }
});

test("webOS installer mirror matches RELEASES_REPO", async () => {
  const source = await readSource("services/webos/src/appUpdateInstaller.js");
  const [owner, repo] = RELEASES_REPO.split("/");
  // The pathname regex escapes its slashes; normalize before matching.
  const normalized = source.split("\\/").join("/");
  assert.ok(
    normalized.includes(`/${owner}/${repo}/releases/download/`),
    "appUpdateInstaller.js does not mirror RELEASES_REPO"
  );
});

test("webOS updater test fixture uses the shared download base", async () => {
  const source = await readSource("scripts/test-webos-app-updater.mjs");
  assert.ok(
    source.includes(RELEASE_DOWNLOAD_BASE),
    "test-webos-app-updater.mjs drifted from RELEASE_DOWNLOAD_BASE"
  );
});
