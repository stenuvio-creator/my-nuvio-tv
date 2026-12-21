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
