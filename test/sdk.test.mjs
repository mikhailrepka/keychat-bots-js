import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { KeyChatBot, verifyWebhook } from "../dist/index.js";

test("verifies signed webhook", () => {
  const body = JSON.stringify({ api_version: "1", id: "event", type: "endpoint.test", occurred_at: new Date().toISOString(), bot_id: "bot", data: {} });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", "secret").update(`${timestamp}.${body}`).digest("hex");
  assert.equal(verifyWebhook(body, { "X-KeyChat-Timestamp": timestamp, "X-KeyChat-Signature": `v1=${signature}` }, "secret").type, "endpoint.test");
});

test("downloads bot-scoped media with authorization", async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, init) => {
    captured = { url, init };
    return new Response(new Uint8Array([1, 2, 3]), {
      headers: {
        "content-type": "image/png",
        "content-disposition": "inline; filename*=UTF-8''photo.png",
      },
    });
  };
  try {
    const media = await new KeyChatBot("token").downloadMedia("wokey.pro", "media-id");
    assert.equal(captured.url, "https://chat.wokey.pro/_keychat/v1/bot/media/download/wokey.pro/media-id");
    assert.equal(captured.init.headers.Authorization, "Bearer token");
    assert.deepEqual([...media.data], [1, 2, 3]);
    assert.equal(media.contentType, "image/png");
    assert.equal(media.filename, "photo.png");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("reads one reply target with an encoded event id", async () => {
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, init) => {
    captured = { url, init };
    return Response.json({ chat_id: "chat", from_bot: false, message: { id: "$event", text: "Hello", caption: null, content: {}, attachments: [] } });
  };
  try {
    const result = await new KeyChatBot("token").getMessage("$event/part", "chat id");
    assert.equal(captured.url, "https://chat.wokey.pro/_keychat/v1/bot/messages/%24event%2Fpart?chat_id=chat%20id");
    assert.equal(captured.init.headers.Authorization, "Bearer token");
    assert.equal(result.message.text, "Hello");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
