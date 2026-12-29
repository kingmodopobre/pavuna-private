import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { tmpdir } from "node:os";
import path from "node:path";
import { createDrummerDuckClient, findTikTokURL, selectVideoVariants, validateMP4 } from "../services/drummerduck.js";
import { createTikTokHandler } from "../services/tiktokCommand.js";
import { findCommandImport, formatCommand } from "../utils/index.js";

const originalURL = "https://www.tiktok.com/@pavuna/video/123456789?lang=pt&share=1";
const variant = (overrides = {}) => ({ url: "https://cdn.example.com/video.mp4", width: 1080, height: 1920, quality: "1920p", container: "mp4", size: 96, ...overrides });
const payload = (variants = [variant()]) => ({ ok: true, data: { media: [{ type: "video", variants }] } });
const response = (data, status = 200, headers = {}) => ({ status, headers, body: Readable.from([Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data))]) });
const videoResponse = () => response(Buffer.alloc(96, 1), 200, { "content-type": "video/mp4", "content-length": "96" });
async function directory(t) {
  const value = await mkdtemp(path.join(tmpdir(), "pavuna-tiktok-"));
  t.after(() => rm(value, { recursive: true, force: true }));
  return value;
}
function options(tempDirectory, request, extra = {}) {
  return { tempDirectory, request, apiKey: () => "", probe: async () => {}, wait: async () => {}, ...extra };
}

test("TikTok URL parser accepts full, mobile and short links in messages and replies and blocks domain spoofing", () => {
  for (const host of ["www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com", "tiktok.com"]) {
    const url = `https://${host}/x?lang=pt&share=1`;
    assert.equal(findTikTokURL(`olha isso ${url} agora`), url);
    assert.equal(findTikTokURL("", url), url);
  }
  assert.equal(findTikTokURL(`(${originalURL})`), originalURL);
  for (const url of ["https://tiktok.com.evil.com/x", "https://eviltiktok.com/x", "https://tiktok.com@evil.com/x", "https://x@tiktok.com/x", "http://tiktok.com/x", "https://tiktok.com:444/x", "https://127.0.0.1/?tiktok.com"]) {
    assert.throws(() => findTikTokURL(url), (error) => error.code === "INVALID_URL");
  }
});

test("quality uses pixel area, bitrate and size rather than the quality label; excludes incompatible or oversized media", () => {
  const data = { media: [{ type: "image", variants: [variant({ width: 10000 })] }, { type: "video", variants: [
    variant({ quality: "1080p", width: 720, height: 1280, bitrate: 2000 }),
    variant({ quality: "1920p", width: 1080, height: 1920, bitrate: 3000 }),
    variant({ width: 2160, height: 3840, size: 10000 }),
    variant({ container: "webm", mimeType: "video/webm", url: "https://cdn.example.com/video.webm" }),
    variant({ codec: "hevc" }), variant({ url: "https://127.0.0.1/video.mp4" }),
  ] }] };
  const selected = selectVideoVariants(data, 1024);
  assert.equal(selected.length, 2); assert.equal(selected[0].quality, "1920p");
});

test("download authenticates only extraction, streams the file, records limits and cleans up after consumption", async (t) => {
  const tempDirectory = await directory(t);
  const calls = [];
  const client = createDrummerDuckClient(options(tempDirectory, async (url, settings) => {
    calls.push({ url, settings });
    return url.includes("/extract") ? response(payload(), 200, { "x-ratelimit-limit": "300", "x-ratelimit-remaining": "299", "x-ratelimit-reset": "9999999999" }) : videoResponse();
  }, { apiKey: () => "test-only-api-key" }));
  let file;
  await client.withVideo(originalURL, async (value) => { file = value; assert.equal((await readFile(value)).length, 96); });
  assert.equal(calls[0].settings.method, "POST");
  assert.equal(JSON.parse(calls[0].settings.body).url, originalURL);
  assert.equal(calls[0].settings.headers.Authorization, "Bearer test-only-api-key");
  assert.equal(calls[1].settings.headers, undefined);
  assert.equal(client.getRateLimit().remaining, "299");
  await assert.rejects(readFile(file), { code: "ENOENT" });
  assert.deepEqual(await readdir(tempDirectory), []);
});

test("simultaneous users share one download until the last consumer finishes", async (t) => {
  const tempDirectory = await directory(t);
  let requests = 0;
  let finish;
  const waiting = new Promise((resolve) => { finish = resolve; });
  const client = createDrummerDuckClient(options(tempDirectory, async (url) => { requests++; return url.includes("/extract") ? response(payload()) : videoResponse(); }));
  const seen = [];
  await Promise.all([client.withVideo(originalURL, async (file) => { seen.push(file); await waiting; assert.equal((await readFile(file)).length, 96); }),
    client.withVideo(originalURL, async (file) => { seen.push(file); finish(); })]);
  assert.equal(requests, 2); assert.equal(seen[0], seen[1]);
  assert.deepEqual(await readdir(tempDirectory), []);
});

test("send failure releases files; no temporary URL or file remains cached", async (t) => {
  const tempDirectory = await directory(t);
  let requests = 0;
  const client = createDrummerDuckClient(options(tempDirectory, async (url) => { requests++; return url.includes("/extract") ? response(payload()) : videoResponse(); }));
  await assert.rejects(client.withVideo(originalURL, async () => { throw new Error("send failed"); }), /send failed/);
  assert.deepEqual(await readdir(tempDirectory), []);
  await client.withVideo(originalURL, async () => {});
  assert.equal(requests, 4);
});

test("an expired direct link tries another variant and the fallback stays inside DrummerDuck with encoded parameters", async (t) => {
  const tempDirectory = await directory(t);
  const calls = [];
  const client = createDrummerDuckClient(options(tempDirectory, async (url) => {
    calls.push(url);
    if (url.includes("/extract")) return response(payload([variant(), variant({ url: "https://cdn.example.com/lower.mp4", width: 720, height: 1280, quality: "720p" })]));
    if (url.includes("/api/download?")) return videoResponse();
    return response({}, 403);
  }));
  await client.withVideo(originalURL, async () => {});
  assert.equal(calls.length, 4);
  const fallback = new URL(calls.at(-1));
  assert.equal(fallback.origin, "https://download-tktk-video.drummerduck.com");
  assert.equal(fallback.searchParams.get("url"), originalURL);
  assert.equal(fallback.searchParams.get("quality"), "1920p");
});

test("actual size overflow selects a lower variant even when the larger size was not known", async (t) => {
  const tempDirectory = await directory(t);
  const selected = [];
  const client = createDrummerDuckClient(options(tempDirectory, async (url) => {
    if (url.includes("/extract")) return response(payload([variant({ size: 0 }), variant({ url: "https://cdn.example.com/small.mp4", width: 720, height: 1280 })]));
    selected.push(url);
    if (url.includes("/video.mp4")) return response(Buffer.alloc(256), 200, { "content-type": "video/mp4" });
    return videoResponse();
  }, { maxBytes: 128 }));
  await client.withVideo(originalURL, async () => {});
  assert.equal(selected.length, 2); assert(selected[1].includes("small.mp4"));
});

for (const code of ["INVALID_URL", "NOT_FOUND", "NO_MEDIA", "PROTECTED", "RATE_LIMITED", "UPSTREAM_ERROR"]) {
  test(`DrummerDuck ${code} is contained and releases resources`, async (t) => {
    const tempDirectory = await directory(t);
    let requests = 0;
    const client = createDrummerDuckClient(options(tempDirectory, async () => { requests++; return response({ ok: false, error: { code, message: "private vendor internals" } }); }));
    await assert.rejects(client.withVideo(originalURL, async () => assert.fail("unexpected consumer")), (error) => error.code === code && !error.message.includes("internals"));
    assert.equal(requests, code === "UPSTREAM_ERROR" ? 3 : 1);
    assert.deepEqual(await readdir(tempDirectory), []);
  });
}

test("HTTP 429 respects long Retry-After and rejects another extraction without another API call", async (t) => {
  const tempDirectory = await directory(t);
  let requests = 0;
  const client = createDrummerDuckClient(options(tempDirectory, async () => { requests++; return response({}, 429, { "retry-after": "60" }); }));
  for (const url of [originalURL, "https://vt.tiktok.com/other/"]) await assert.rejects(client.withVideo(url, async () => {}), (error) => error.code === "RATE_LIMITED");
  assert.equal(requests, 1);
});

test("HTTP 500/502/503/504 and timeouts have bounded retries; invalid JSON is rejected", async (t) => {
  const tempDirectory = await directory(t);
  for (const status of [500, 502, 503, 504, "timeout", "bad-json"]) {
    let requests = 0;
    const client = createDrummerDuckClient(options(tempDirectory, async () => {
      requests++;
      if (status === "timeout") { const error = new Error("timeout"); error.name = "TimeoutError"; throw error; }
      return status === "bad-json" ? response(Buffer.from("invalid JSON")) : response({}, status);
    }));
    await assert.rejects(client.withVideo(originalURL, async () => {}), (error) => error.code === (status === "timeout" ? "TIMEOUT" : "UPSTREAM_ERROR"));
    assert.equal(requests, 3);
  }
  assert.deepEqual(await readdir(tempDirectory), []);
});

test("oversized metadata, absent video, corrupt media and failed probes are rejected", async (t) => {
  const tempDirectory = await directory(t);
  const cases = [
    [payload([variant({ size: 10000 })]), videoResponse, "SIZE_LIMIT"],
    [{ ok: true, data: { media: [] } }, videoResponse, "NO_MEDIA"],
    [payload(), () => response(Buffer.from("<html>error</html>"), 200, { "content-type": "text/html" }), "CORRUPT"],
  ];
  for (const [data, media, code] of cases) {
    const client = createDrummerDuckClient(options(tempDirectory, async (url) => url.includes("/extract") ? response(data) : media(), { maxBytes: 128 }));
    await assert.rejects(client.withVideo(originalURL, async () => {}), (error) => error.code === code);
  }
  assert.deepEqual(await readdir(tempDirectory), []);
});

test("MP4 checks reject truncated atoms and incompatible codecs before WhatsApp sending", async (t) => {
  const tempDirectory = await directory(t);
  const file = path.join(tempDirectory, "test.mp4");
  const atom = (type) => { const buffer = Buffer.alloc(16); buffer.writeUInt32BE(16); buffer.write(type, 4); return buffer; };
  await writeFile(file, Buffer.concat([atom("ftyp"), atom("moov"), atom("mdat")]));
  const validProbe = async (name, args) => {
    assert.equal(name, "ffprobe"); assert.equal(args.at(-1), file);
    return { stdout: JSON.stringify({ streams: [{ codec_type: "video", codec_name: "h264" }], format: { duration: "1" } }) };
  };
  await validateMP4(file, { run: validProbe });
  await assert.rejects(validateMP4(file, { run: async () => ({ stdout: JSON.stringify({ streams: [{ codec_type: "video", codec_name: "hevc" }], format: { duration: "1" } }) }) }), (error) => error.code === "CORRUPT");
  await writeFile(file, Buffer.concat([atom("ftyp"), atom("moov").subarray(0, 12)]));
  await assert.rejects(validateMP4(file, { run: validProbe }), (error) => error.code === "CORRUPT");
});

test("command aliases, original quoting, playable streaming video, audio extraction and error containment", async (t) => {
  for (const alias of ["tik-tok", "ttk", "tik", "tiktok", "tik-tok-audio", "tik-tok-mp3", "tik-audio", "tik-mp3", "ttk-audio", "ttk-mp3"]) assert.equal((await findCommandImport(formatCommand(alias))).type, "member", alias);
  const tempDirectory = await directory(t);
  const file = path.join(tempDirectory, "video.mp4"); await writeFile(file, Buffer.alloc(96));
  const webMessage = { key: { remoteJid: "123@g.us", id: "original" } };
  let sent;
  const errors = [];
  const client = { withVideo: async (url, consumer) => { assert.equal(url, originalURL); await consumer(file); } };
  const context = { fullArgs: "", replyText: `vídeo ${originalURL}`, remoteJid: webMessage.key.remoteJid, webMessage,
    socket: { sendMessage: async (jid, content, settings) => { sent = { jid, content, settings }; } },
    sendWaitReact: async () => {}, sendSuccessReact: async () => {}, sendErrorReply: async (text) => errors.push(text) };
  await createTikTokHandler({ client })(context);
  assert.deepEqual(sent.content, { video: { url: file }, mimetype: "video/mp4" });
  assert.equal(sent.settings.quoted, webMessage);
  let audioFile;
  await createTikTokHandler({ client, audio: true, convert: async (input, output) => { audioFile = output; await writeFile(output, Buffer.from("test audio")); } })(context);
  assert.equal(sent.content.mimetype, "audio/mpeg"); assert.equal(sent.content.audio.url, audioFile);
  await assert.rejects(readFile(audioFile), { code: "ENOENT" });
  await createTikTokHandler({ client })({ ...context, socket: { sendMessage: async () => { throw new Error("secret"); } } });
  assert.equal(errors.length, 1); assert.match(errors[0], /WhatsApp/); assert(!errors[0].includes("secret"));
});
