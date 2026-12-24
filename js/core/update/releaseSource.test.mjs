import assert from "node:assert/strict";
import test from "node:test";

import {
  RELEASES_REPO,
  RELEASE_DOWNLOAD_BASE,
  latestReleaseApiUrl,
  releaseDownloadBase,
  isReleaseDownloadUrl
} from "./releaseSource.js";

test("RELEASES_REPO names this fork as the only release source", () => {
  assert.equal(RELEASES_REPO, "stenuvio-creator/my-nuvio-tv");
});

test("RELEASE_DOWNLOAD_BASE points at the fork's download endpoint", () => {
  assert.equal(
    RELEASE_DOWNLOAD_BASE,
    "https://github.com/stenuvio-creator/my-nuvio-tv/releases/download/"
  );
});

test("latestReleaseApiUrl resolves the fork's latest release", () => {
  assert.equal(
    latestReleaseApiUrl(),
    "https://api.github.com/repos/stenuvio-creator/my-nuvio-tv/releases/latest"
  );
});

test("releaseDownloadBase builds a tag-scoped download base", () => {
  assert.equal(
    releaseDownloadBase("1.7.1"),
    "https://github.com/stenuvio-creator/my-nuvio-tv/releases/download/1.7.1/"
  );
});

test("isReleaseDownloadUrl accepts this fork's release assets", () => {
  assert.equal(
    isReleaseDownloadUrl(
      "https://github.com/stenuvio-creator/my-nuvio-tv/releases/download/1.7.1/NuvioTV-Tizen-1.7.1.wgt"
    ),
    true
  );
});

test("isReleaseDownloadUrl rejects upstream release assets", () => {
  assert.equal(
    isReleaseDownloadUrl(
      "https://github.com/NuvioMedia/NuvioTVSmart/releases/download/1.7.1/x.wgt"
    ),
    false
  );
});
