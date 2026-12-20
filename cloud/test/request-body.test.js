import test from "node:test";
import assert from "node:assert/strict";
import { BodyTooLarge, readBoundedJSON } from "../request-body.js";

const request = (body, headers = {}) => new Request("https://example.test/api/command", {
  method: "POST", body, headers, duplex: "half",
});

test("accepts JSON with no declared content length", async () => {
  assert.deepEqual(await readBoundedJSON(request('{"action":"pause"}')), { action: "pause" });
});

test("checks actual bytes even with an understated length", async () => {
  await assert.rejects(readBoundedJSON(request('"éé"', {"content-length":"1"}), 5), BodyTooLarge);
});

test("rejects oversized declared length", async () => {
  await assert.rejects(readBoundedJSON(request("{}", {"content-length":"100"}), 10), BodyTooLarge);
});

test("accepts exact byte boundary", async () => {
  assert.equal(await readBoundedJSON(request('"é"'), 4), "é");
});

test("rejects invalid JSON and invalid UTF-8", async () => {
  await assert.rejects(readBoundedJSON(request("{")), SyntaxError);
  await assert.rejects(readBoundedJSON(request(new Uint8Array([0x22, 0xff, 0x22]))), TypeError);
});

test("rejects streamed chunks crossing the limit", async () => {
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array([34, 97]));
      controller.enqueue(new Uint8Array([98, 34]));
      controller.close();
    }
  });
  await assert.rejects(readBoundedJSON(request(body), 3), BodyTooLarge);
});

test("decodes multibyte characters split across chunks", async () => {
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array([34, 195]));
      controller.enqueue(new Uint8Array([169, 34]));
      controller.close();
    }
  });
  assert.equal(await readBoundedJSON(request(body), 4), "é");
});
