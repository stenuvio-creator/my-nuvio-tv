import assert from "node:assert/strict";
import { test } from "node:test";

import {
  selectTorboxAutoPlayStream,
  TORBOX_AUTO_PLAY_MAX_BYTES
} from "./streamAutoPlaySelector.js";

const GB = 1024 * 1024 * 1024;

function torrentStream(overrides = {}) {
  return {
    id: "stream",
    infoHash: "abcdef0123456789",
    behaviorHints: { videoSize: 10 * GB },
    ...overrides
  };
}

test("the fork cap is 30 GB", () => {
  assert.equal(TORBOX_AUTO_PLAY_MAX_BYTES, 30 * GB);
});

test("picks the first playable debrid-routed stream under the cap, in picker order", () => {
  const streams = [
    torrentStream({ id: "too-big", behaviorHints: { videoSize: 40 * GB } }),
    torrentStream({ id: "unknown-size", behaviorHints: {} }),
    torrentStream({
      id: "direct-url",
      infoHash: undefined,
      url: "http://cdn.example/video.mkv",
      behaviorHints: { videoSize: 5 * GB }
    }),
    torrentStream({ id: "first-match", behaviorHints: { videoSize: 12 * GB } }),
    torrentStream({ id: "second-match", behaviorHints: { videoSize: 1 * GB } })
  ];
  const picked = selectTorboxAutoPlayStream(streams);
  assert.equal(picked?.id, "first-match", "oversized/unknown/direct skipped, order kept");
});

test("a stream of exactly 30 GB is excluded, one byte under is included", () => {
  assert.equal(
    selectTorboxAutoPlayStream([torrentStream({ behaviorHints: { videoSize: 30 * GB } })]),
    null,
    "cap is exclusive"
  );
  assert.equal(
    selectTorboxAutoPlayStream([torrentStream({ behaviorHints: { videoSize: 30 * GB - 1 } })])?.id,
    "stream"
  );
});

test("debrid cache states that cannot start playback never match", () => {
  const notCached = torrentStream({
    debridCacheStatus: { state: "NOT_CACHED" },
    behaviorHints: { videoSize: 4 * GB }
  });
  assert.equal(selectTorboxAutoPlayStream([notCached]), null);

  const cached = torrentStream({
    debridCacheStatus: { state: "CACHED" },
    behaviorHints: { videoSize: 4 * GB }
  });
  assert.equal(selectTorboxAutoPlayStream([cached])?.id, "stream");
});

test("disabled TorBox configuration and empty lists return null", () => {
  assert.equal(selectTorboxAutoPlayStream([torrentStream()], { torboxConfigured: false }), null);
  assert.equal(selectTorboxAutoPlayStream([]), null);
  assert.equal(selectTorboxAutoPlayStream(null), null);
});

const TORBOX_ADDON_URL =
  "https://torrentio.strem.fun/providers=yts|sort=qualitysize|debridprovider=TorBox|debridapikey=SECRET/movie.json";

test("matches a direct link from a TorBox-configured add-on without any Nuvio key", () => {
  const addonLink = {
    id: "tb1",
    addonBaseUrl: TORBOX_ADDON_URL,
    url: "https://torrentio.strem.fun/debrid/abc/video.mkv",
    description: "Movie.2024.1080p.WEB-DL 👤 12 💾 1.81 GB ⚙️ TPB"
  };
  const picked = selectTorboxAutoPlayStream([addonLink], {
    torboxConfigured: false,
    torboxAddonUrls: [TORBOX_ADDON_URL]
  });
  assert.equal(picked?.id, "tb1", "size comes from the free-text description");
});

test("free-text size over the cap is excluded, unknown size stays excluded", () => {
  const bigText = {
    id: "big",
    addonBaseUrl: TORBOX_ADDON_URL,
    url: "https://torrentio.strem.fun/debrid/x/video.mkv",
    description: "💾 40 GB"
  };
  assert.equal(
    selectTorboxAutoPlayStream([bigText], {
      torboxConfigured: false,
      torboxAddonUrls: [TORBOX_ADDON_URL]
    }),
    null,
    "40 GB text size fails the 30 GB cap"
  );
  const noSize = {
    id: "nosize",
    addonBaseUrl: TORBOX_ADDON_URL,
    url: "https://torrentio.strem.fun/debrid/y/video.mkv",
    description: "No size info here"
  };
  assert.equal(
    selectTorboxAutoPlayStream([noSize], {
      torboxConfigured: false,
      torboxAddonUrls: [TORBOX_ADDON_URL]
    }),
    null,
    "unknown size is never guessed"
  );
});

test("a stream explicitly marked with sourceProviderId torbox matches without configuration", () => {
  const marked = {
    id: "marked",
    sourceProviderId: "torbox",
    url: "https://easy.example/dl/video.mp4",
    behaviorHints: { videoSize: 2 * GB }
  };
  assert.equal(selectTorboxAutoPlayStream([marked])?.id, "marked");
});
