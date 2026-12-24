import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { defaultTizenPackageId } from "./package-tizen.mjs";

const workflowUrl = new URL("../.github/workflows/release-platform-artifacts.yml", import.meta.url);

test("release workflow packages the identity the build produces", async () => {
  const workflow = await readFile(workflowUrl, "utf8");
  assert.ok(
    workflow.includes("set -- " + defaultTizenPackageId + "_*.wgt"),
    `workflow glob does not follow defaultTizenPackageId (${defaultTizenPackageId})`
  );
});

test("release workflow keeps the updater's expected asset names", async () => {
  const workflow = await readFile(workflowUrl, "utf8");
  assert.ok(workflow.includes('TARGET_FILE="NuvioTV-Tizen-${TAG_NAME}.wgt"'), "WGT target renamed");
  assert.ok(
    workflow.includes('unzip -p "$PACKAGE_NAME" update.json > "$PACKAGE_NAME.json"'),
    "update.json sidecar upload missing"
  );
});

test("webosbrew metadata rewrite points at this repository", async () => {
  const workflow = await readFile(workflowUrl, "utf8");
  const rewriteLines = workflow.split("\n").filter((line) => line.includes("ipkUrl"));
  assert.ok(rewriteLines.length > 0, "no ipkUrl rewrite in the workflow");
  for (const line of rewriteLines) {
    assert.ok(
      !line.includes("NuvioMedia/NuvioTVSmart"),
      "webosbrew metadata still points at upstream downloads"
    );
    assert.ok(
      line.includes("process.env.GITHUB_REPOSITORY"),
      "webosbrew metadata does not use the running repository"
    );
  }
});

test("webOS homebrew metadata job stays gated off on the fork", async () => {
  const workflow = await readFile(workflowUrl, "utf8");
  assert.ok(workflow.includes("vars.WEBOS_REPO != ''"), "WEBOS_REPO gate missing");
});
