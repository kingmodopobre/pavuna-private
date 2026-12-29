import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { mkdtemp, rm, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { createTikTokDownloader, DrummerDuckError } from "../services/drummerduck.js";
import { createTikTokHandler } from "../services/tiktokCommand.js";
import { createPrivateTikTokHandler } from "../services/privateTikTok.js";
import { createProviderCircuit } from "../services/tiktokCircuit.js";
import { tiktokLog } from "../services/tiktokErrors.js";
import { createTikWMExtractor } from "../services/tikwm.js";

const input = "https://vt.tiktok.com/OwnSilentTest/?share=1";
const response = (data, status = 200, headers = {}) => ({ status, headers, body: Readable.from([Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data))]) });
const original = await readFile(new URL("./fixtures/tiktok-silent-original.mp4", import.meta.url));
const movie = () => response(original, 200, { "content-type": "video/mp4", "content-length": String(original.length) });
const primary = (variants = [{ url: "https://cdn.example.com/without-extension?token=signed", width: 1080, height: 1920, quality: "1920p", container: "mp4", mimeType: "video/mp4", size: original.length }]) => response({ ok: true, data: { media: [{ type: "video", variants }] } });
const secondary = (data = { hdplay: "https://cdn.example.com/hd", play: "https://cdn.example.com/normal", hd_size: original.length, size: original.length }) => response({ code: 0, data });
const isPrimary = (url) => url.startsWith("https://download-tktk-video.drummerduck.com/");
const isSecondary = (url) => url.startsWith("https://www.tikwm.com/api/");
async function clientFor(t, request, extra = {}) {
  const tempDirectory = await mkdtemp(path.join(tmpdir(), "pavuna-fallback-"));
  t.after(() => rm(tempDirectory, { recursive: true, force: true }));
  let time = 0;
  const client = createTikTokDownloader({ request, tempDirectory, apiKey: () => "", probe: async () => {}, log: () => {},
    now: () => time, wait: async (ms) => { time += ms; }, ...extra });
  return { client, tempDirectory, advance: (ms) => { time += ms; } };
}

test("working DrummerDuck sends vertical MP4 without requiring a URL extension or querying TikWM", async (t) => {
  const calls = [];
  const { client } = await clientFor(t, async (url) => { calls.push(url); if (isSecondary(url)) assert.fail("unnecessary fallback"); return isPrimary(url) ? primary() : movie(); });
  await client.withVideo(input, async (file) => assert.deepEqual(await readFile(file), original));
  assert.equal(calls.length, 2);
});

for (const reason of [429, 500, 502, 503, 504, "timeout", "dns", "json", "empty", "no-media"]) {
  test(`DrummerDuck ${reason} falls back automatically to TikWM`, async (t) => {
    const calls = [];
    const { client, tempDirectory } = await clientFor(t, async (url) => {
      calls.push(url);
      if (isPrimary(url)) {
        if (reason === "timeout" || reason === "dns") { const error = new Error("private URL must not leak"); error.name = reason === "timeout" ? "TimeoutError" : "Error"; error.code = "ENOTFOUND"; throw error; }
        if (reason === "json") return response(Buffer.from("<html>upstream</html>"));
        if (reason === "empty") return response(Buffer.alloc(0));
        if (reason === "no-media") return response({ ok: true, data: { media: [] } });
        return response({}, reason, reason === 429 ? { "retry-after": "60" } : {});
      }
      return isSecondary(url) ? secondary() : movie();
    });
    let count = 0; await client.withVideo(input, async () => count++);
    assert.equal(count, 1); assert.equal(calls.filter(isPrimary).length, 1); assert.equal(calls.filter(isSecondary).length, 1);
    assert.deepEqual(await readdir(tempDirectory), []);
  });
}

test("private, invalid and removed videos never fall back or count as infrastructure failures", async (t) => {
  for (const code of ["PROTECTED", "INVALID_URL", "NOT_FOUND"]) {
    const { client } = await clientFor(t, async (url) => { if (!isPrimary(url)) assert.fail("privacy/access bypass"); return response({ ok: false, error: { code } }); });
    await assert.rejects(client.withVideo(input, async () => {}), (error) => error.code === code);
    assert.equal(client.getCircuitState().failures, 0);
  }
});

test("expired, HTML and corrupt DrummerDuck variants exhaust primary options before reserve", async (t) => {
  for (const failure of ["expired", "html", "corrupt"]) {
    const calls = [];
    const { client } = await clientFor(t, async (url) => {
      calls.push(url);
      if (url.includes("/extract")) return primary();
      if (isSecondary(url)) return secondary();
      if (isPrimary(url) || url.includes("without-extension")) return failure === "expired" ? response({}, 403) : failure === "html" ? response(Buffer.from("<html>"), 200, { "content-type": "text/html" }) : response(Buffer.alloc(8), 200, { "content-type": "video/mp4" });
      return movie();
    });
    await client.withVideo(input, async () => {});
    assert(calls.findIndex(isSecondary) > calls.findIndex((url) => url.includes("/api/download?")));
  }
});

test("TikWM selects normal when HD is absent, exceeds the limit or is corrupt", async (t) => {
  for (const mode of ["absent", "oversize", "corrupt"]) {
    const mediaCalls = [];
    const { client } = await clientFor(t, async (url) => {
      if (isPrimary(url)) return response({}, 503);
      if (isSecondary(url)) return secondary({ ...(mode === "absent" ? {} : { hdplay: "https://cdn.example.com/hd", hd_size: mode === "oversize" ? 999999 : original.length }), play: "https://cdn.example.com/normal", size: original.length });
      mediaCalls.push(url); return url.endsWith("/hd") ? response(Buffer.alloc(8), 200, { "content-type": "video/mp4" }) : movie();
    }, { maxBytes: 10000 });
    await client.withVideo(input, async () => {});
    assert.equal(mediaCalls.at(-1), "https://cdn.example.com/normal");
    assert.equal(mediaCalls.length, mode === "corrupt" ? 2 : 1);
  }
});

test("consecutive primary failures open the circuit and a later successful probe restores priority", async (t) => {
  let primaryHealthy = false; let primaryCalls = 0; let secondaryCalls = 0;
  const { client, advance } = await clientFor(t, async (url) => {
    if (isPrimary(url)) { primaryCalls++; return primaryHealthy ? primary() : response({}, 503); }
    if (isSecondary(url)) { secondaryCalls++; return secondary(); } return movie();
  }, { failureThreshold: 2, cooldownMs: 10000 });
  for (let i = 0; i < 3; i++) await client.withVideo(`https://vt.tiktok.com/test${i}/`, async () => {});
  assert.equal(primaryCalls, 2); assert.equal(secondaryCalls, 3);
  primaryHealthy = true; advance(11000);
  await client.withVideo("https://vt.tiktok.com/recovered/", async () => {});
  assert.equal(primaryCalls, 3); assert.equal(secondaryCalls, 3); assert.equal(client.getCircuitState().failures, 0);
  await client.withVideo("https://vt.tiktok.com/again/", async () => {}); assert.equal(primaryCalls, 4);
});

test("only one half-open probe runs and invalid inputs never open the provider circuit", () => {
  let time = 0; const circuit = createProviderCircuit({ now: () => time, threshold: 1, cooldownMs: 100 });
  circuit.failure(new DrummerDuckError("INVALID_URL")); assert.equal(circuit.state().failures, 0);
  circuit.failure(new DrummerDuckError("UPSTREAM_ERROR")); assert.equal(circuit.allow(), false);
  time = 101; assert.equal(circuit.allow(), true); assert.equal(circuit.allow(), false);
  circuit.success(); assert.equal(circuit.allow(), true);
});

test("anonymous requests never send empty, undefined or null bearer values; media and TikWM never receive the key", async (t) => {
  for (const key of [undefined, null, "", " ", "undefined", "null", "test-key-only"]) {
    const calls = [];
    const { client } = await clientFor(t, async (url, options) => { calls.push({ url, options }); return isPrimary(url) ? response({}, 503) : isSecondary(url) ? secondary() : movie(); }, { apiKey: () => key });
    await client.withVideo(input, async () => {});
    assert.equal(calls[0].options.headers.Authorization, key === "test-key-only" ? "Bearer test-key-only" : undefined);
    assert.equal(calls[1].options.headers?.Authorization, undefined); assert.equal(calls[2].options.headers?.Authorization, undefined);
  }
});

test("concurrent tracked links share extraction; send failure triggers no additional provider calls", async (t) => {
  let calls = 0; let sends = 0;
  const { client, tempDirectory } = await clientFor(t, async (url) => { calls++; return isPrimary(url) ? primary() : movie(); });
  await Promise.all([client.withVideo("https://www.tiktok.com/@a/video/123?share=1", async () => {}), client.withVideo("https://www.tiktok.com/@a/video/123?share=2", async () => {})]);
  assert.equal(calls, 2);
  const errors = [];
  const handler = createTikTokHandler({ client, log: () => {} });
  const context = { fullArgs: input, remoteJid: "123@g.us", webMessage: { key: { id: "duplicate" } },
    socket: { sendMessage: async () => { sends++; throw new Error("signed media URL must not appear"); } }, sendWaitReact: async () => {}, sendSuccessReact: async () => {}, sendErrorReply: async (text) => errors.push(text) };
  await Promise.all([handler(context), handler(context)]);
  assert.equal(sends, 1); assert.equal(calls, 4); assert.equal(errors.length, 1); assert.match(errors[0], /WhatsApp/);
  assert.deepEqual(await readdir(tempDirectory), []);
});

test("both APIs failing leaves no files and returns one final error", async (t) => {
  const { client, tempDirectory } = await clientFor(t, async () => response({}, 503));
  const errors = [];
  await createTikTokHandler({ client, log: () => {} })({ fullArgs: input, remoteJid: "123@g.us", socket: {}, webMessage: { key: { id: "one" } }, sendWaitReact: async () => {}, sendSuccessReact: async () => {}, sendErrorReply: async (text) => errors.push(text) });
  assert.equal(errors.length, 1); assert.match(errors[0], /indisponível/); assert.deepEqual(await readdir(tempDirectory), []);
});

test("TikWM Retry-After blocks new extractions without hammering either API", async (t) => {
  let calls = 0;
  const { client } = await clientFor(t, async (url) => {
    calls++; return response({}, 429, { "retry-after": isPrimary(url) ? "60" : "120" });
  });
  await assert.rejects(client.withVideo(input, async () => {}), (error) => error.code === "RATE_LIMITED" && error.retryAfter === 120);
  await assert.rejects(client.withVideo("https://vt.tiktok.com/another/", async () => {}), (error) => error.code === "RATE_LIMITED");
  assert.equal(calls, 2);
});

test("a private flag from TikWM stops processing before any media request", async (t) => {
  const calls = [];
  const { client } = await clientFor(t, async (url) => {
    calls.push(url);
    if (isPrimary(url)) return response({}, 503);
    if (isSecondary(url)) return secondary({ is_private: "1", hdplay: "https://cdn.example.com/private" });
    assert.fail("private media must never be requested");
  });
  await assert.rejects(client.withVideo(input, async () => {}), (error) => error.code === "PROTECTED");
  assert.equal(calls.length, 2);
});

test("incompatible codecs trigger one conversion and a second probe without a new extraction", async (t) => {
  let calls = 0; let probes = 0; let conversions = 0;
  const { client } = await clientFor(t, async (url) => { calls++; return isPrimary(url) ? primary() : movie(); }, {
    probe: async () => { if (++probes === 1) { const error = new DrummerDuckError("CORRUPT"); error.incompatible = true; error.copyVideo = true; throw error; } },
    convert: async (_file, settings) => { conversions++; assert.equal(settings.copyVideo, true); assert(settings.signal instanceof AbortSignal); },
  });
  await client.withVideo(input, async () => {});
  assert.equal(calls, 2); assert.equal(probes, 2); assert.equal(conversions, 1);
});

test("a TikWM caller can time out while another extraction holds the API queue", async () => {
  let calls = 0;
  const extract = createTikWMExtractor({ request: async () => {
    calls++; await new Promise((resolve) => setTimeout(resolve, 80)); return secondary();
  } });
  const first = extract(input, AbortSignal.timeout(500));
  const second = extract(input, AbortSignal.timeout(15));
  await assert.rejects(second, (error) => error.name === "TimeoutError");
  assert.equal(calls, 1); await first;
});

test("deadline aborts the active request and cleans the directory", async (t) => {
  const { client, tempDirectory } = await clientFor(t, async (_url, options) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(response({}, 503)), 500);
    options.signal.addEventListener("abort", () => { clearTimeout(timer); reject(options.signal.reason); }, { once: true });
  }), { totalTimeoutMs: 20 });
  await assert.rejects(client.withVideo(input, async () => {}), (error) => error.code === "TIMEOUT");
  assert.deepEqual(await readdir(tempDirectory), []);
});

test("an aborted HTTP stream is reported as timeout even when Node returns ECONNRESET", async (t) => {
  const { client } = await clientFor(t, async (_url, options) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(response({}, 503)), 500);
    options.signal.addEventListener("abort", () => { clearTimeout(timer); const error = new Error("aborted socket"); error.code = "ECONNRESET"; reject(error); }, { once: true });
  }), { totalTimeoutMs: 20 });
  await assert.rejects(client.withVideo(input, async () => {}), (error) => error.code === "TIMEOUT");
});

test("diagnostic logs exclude tokens, URLs and arbitrary exception messages", (t) => {
  const logs = []; const logger = mock.method(console, "info", (value) => logs.push(value)); t.after(() => logger.mock.restore());
  tiktokLog("Falha controlada", { provider: "TikWM", stage: "extract", httpStatus: 503, token: "secret-key", url: "https://cdn.example.com/file?token=secret", quality: "https://cdn.example.com/private" });
  assert.equal(logs.length, 1); assert(!logs[0].includes("secret")); assert(!logs[0].includes("https://")); assert(logs[0].includes("503"));
});

test("private TikTok accepts only the existing prefix and aliases, enforces cooldown and preserves all other private commands", async () => {
  let calls = 0; const warnings = []; const commands = [];
  const handler = createPrivateTikTokHandler({ common: ({ webMessage }) => ({ webMessage, sendWarningReply: async (text) => warnings.push(text), sendErrorReply: async (text) => warnings.push(text) }),
    find: async (name) => { commands.push(name); return { type: "member", command: { name: "tik-tok", handle: async () => calls++ } }; } });
  const dm = (text, id) => ({ key: { remoteJid: "70001@lid", id, fromMe: false }, message: { conversation: text } });
  assert.equal(await handler({}, dm(`$tiktok ${input}`, "a")), true);
  assert.equal(await handler({}, dm(`$tiktok ${input}`, "a")), true);
  assert.equal(await handler({}, dm(`$tik ${input}`, "b")), true); assert.equal(warnings.length, 1);
  assert.equal(calls, 1); assert.deepEqual(commands, ["tiktok"]);
  for (const text of ["$menu", "$exec test", "$brat oi", `!tiktok ${input}`, input]) assert.equal(await handler({}, dm(text, text)), false);
});
