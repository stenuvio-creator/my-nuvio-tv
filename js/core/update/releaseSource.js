// The only place release-source strings live. This fork's releases are the
// update source for every platform; services/webos/src/appUpdateInstaller.js
// mirrors these values (it is CommonJS on old Node) and
// scripts/test-release-source-consistency.mjs pins the mirror.

export const RELEASES_REPO = "stenuvio-creator/my-nuvio-tv";
export const RELEASE_DOWNLOAD_BASE =
  "https://github.com/stenuvio-creator/my-nuvio-tv/releases/download/";

export function latestReleaseApiUrl() {
  return "https://api.github.com/repos/" + RELEASES_REPO + "/releases/latest";
}

export function releaseDownloadBase(tag) {
  return RELEASE_DOWNLOAD_BASE + tag + "/";
}

export function isReleaseDownloadUrl(url) {
  return String(url || "").startsWith(RELEASE_DOWNLOAD_BASE);
}
