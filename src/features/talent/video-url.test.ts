import { test } from "node:test";
import assert from "node:assert/strict";
import { embedUrl, formatTimestamp, parseTimestamp, parseVideoUrl } from "./video-url.ts";

test("recognises the supported hosts", () => {
  assert.equal(parseVideoUrl("https://www.youtube.com/watch?v=abcdefghijk&t=3")?.id, "abcdefghijk");
  assert.equal(parseVideoUrl("https://youtu.be/abcdefghijk?si=x")?.provider, "youtube");
  assert.equal(parseVideoUrl("https://www.youtube.com/shorts/abcdefghijk")?.id, "abcdefghijk");
  assert.deepEqual(parseVideoUrl("https://vimeo.com/123456789/abcdef1234"), { provider: "vimeo", id: "123456789", hash: "abcdef1234" });
  assert.equal(parseVideoUrl("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view")?.provider, "drive");
});
test("refuses lookalikes and unsafe addresses", () => {
  for (const url of ["http://youtu.be/abcdefghijk", "https://youtube.com.evil.test/watch?v=abcdefghijk", "https://evil.test/youtu.be/abcdefghijk",
    "https://youtu.be@evil.test/abcdefghijk", "javascript:alert(1)", "https://www.youtube.com/watch?v=short", "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUv", ""])
    assert.equal(parseVideoUrl(url), null, url);
});
test("uses privacy-friendly players", () => {
  assert.match(embedUrl({ provider: "youtube", id: "abcdefghijk", hash: null }, 61.5) ?? "", /youtube-nocookie\.com.*start=61$/);
  assert.match(embedUrl({ provider: "vimeo", id: "1234567", hash: "abcdef" }, 5) ?? "", /dnt=1.*h=abcdef#t=5s$/);
  assert.equal(embedUrl({ provider: "drive", id: "1AbCdEfGhIjKlMnOpQrStUv", hash: null }), null);
});
test("reads and writes timestamps", () => {
  assert.equal(parseTimestamp("1:15"), 75);
  assert.equal(parseTimestamp("1:02:03"), 3723);
  assert.equal(parseTimestamp("90"), 90);
  for (const bad of ["1:75", "abc", "-4", "", "99:99:99"]) assert.equal(parseTimestamp(bad), null);
  assert.equal(formatTimestamp(75), "1:15");
  assert.equal(formatTimestamp(3723), "1:02:03");
});
