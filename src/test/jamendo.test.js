import assert from "node:assert/strict";
import { test } from "node:test";
import { Readable } from "node:stream";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createJamendoClient } from "../services/jamendo.js";
import { ccLicense, jamendoURL, normalizeTrack, rankTracks, durationText } from "../music/metadata.js";
import { createMusicUsage } from "../music/usage.js";
import { findCommandImport, formatCommand } from "../utils/index.js";

const response = (data, status = 200, headers = {}) => ({ status, headers: { "content-type": "application/json", ...headers }, body: Readable.from([Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data))]) });
export const jamendoTrack = (extra = {}) => ({ id: "12345", name: "Canção da Manhã", artist_name: "Artista de teste", album_name: "Álbum de teste", duration: 187,
  releasedate: "2020-01-02", image: "https://usercontent.jamendo.com/?type=album&id=123", shareurl: "https://www.jamendo.com/track/12345", license_ccurl: "http://creativecommons.org/licenses/by-nc/3.0/",
  audiodownload_allowed: true, audiodownload: "https://prod-1.storage.jamendo.com/download/track/12345/mp32/", ...extra });
const success = (tracks = [jamendoTrack()]) => ({ headers: { code: 0, status: "success" }, results: tracks });
function client(request, extra = {}) { return createJamendoClient({ request, clientId: () => "test-client-id", usage: { reserve() {} }, ...extra }); }

test("music aliases resolve without replacing the legacy play-audio/pa or other download commands", async () => {
  for (const alias of ["play", "musica", "buscar", "playinfo"]) assert.equal((await findCommandImport(alias)).command.name, "musica");
  for (const alias of ["play-audio", "pa"]) assert.equal((await findCommandImport(formatCommand(alias))).command.name, "play-audio");
  assert.equal((await findCommandImport("pv")).command.name, "play-video");
  assert.equal((await findCommandImport("tiktok")).command.name, "tik-tok");
});

test("Jamendo search sets only metadata query parameters, recognizes accents and coalesces equivalent searches", async () => {
  const calls = []; let quota = 0;
  const api = client(async (url, settings) => { calls.push({ url: new URL(url), settings }); return response(success()); }, { usage: { reserve: () => quota++ } });
  const [first, second] = await Promise.all([api.search("  Canção   da manhã "), api.search("CANCAO DA MANHA")]);
  assert.equal(calls.length, 1); assert.equal(quota, 1); assert.deepEqual(first, second);
  assert.equal(calls[0].url.searchParams.get("client_id"), "test-client-id");
  assert.equal(calls[0].url.searchParams.get("search"), "Canção da manhã");
  for (const [key, expected] of Object.entries({ limit: "10", order: "relevance", audioformat: "mp32", audiodlformat: "mp32", include: "licenses", type: "single albumtrack" })) assert.equal(calls[0].url.searchParams.get(key), expected);
  assert.deepEqual(calls[0].settings.allowedOrigins, ["https://api.jamendo.com"]);
  assert(calls[0].settings.signal instanceof AbortSignal);
  assert.equal(first[0].license.name, "CC BY-NC 3.0"); assert.equal(first[0].downloadAllowed, true);
  assert(!JSON.stringify(first).includes("test-client-id"));
  await api.search("canção da manhã"); assert.equal(calls.length, 1);
});

test("artist and album names contribute relevance; single tracks and incomplete optional metadata are supported", async () => {
  const tracks = [normalizeTrack(jamendoTrack({ id: "1", name: "Tema", artist_name: "Outro artista" })), normalizeTrack(jamendoTrack({ id: "2", name: "Outra faixa", artist_name: "Banda Águas Claras", album_name: "" }))];
  assert.equal(rankTracks(tracks, "aguas claras")[0].id, "2");
  const sparse = normalizeTrack(jamendoTrack({ album_name: "", duration: undefined, releasedate: undefined, image: "", album_image: "", shareurl: "", license_ccurl: "", audiodownload_allowed: false }));
  assert.equal(sparse.album, "Single"); assert.equal(sparse.cover, null); assert.equal(sparse.duration, null); assert.equal(sparse.downloadAllowed, false);
  assert.equal(sparse.page, "https://www.jamendo.com/track/12345");
  assert.equal(durationText(187), "3:07"); assert.equal(durationText(null), "—");
  assert.equal(normalizeTrack({ id: "not an id", name: "x" }), null);
});

test("official download is offered only for strict true flag, a recognized license and a valid official URL", () => {
  for (const flag of [false, undefined, "true", 1]) assert.equal(normalizeTrack(jamendoTrack({ audiodownload_allowed: flag })).downloadAllowed, false);
  for (const license of ["", "https://creativecommons.org.evil.com/licenses/by/4.0/", "https://evil.example/licenses/by/4.0/"]) assert.equal(normalizeTrack(jamendoTrack({ license_ccurl: license })).downloadAllowed, false);
  for (const url of ["http://127.0.0.1/audio", "https://prod-1.storage.jamendo.com.evil.com/audio", "https://user:pass@prod-1.storage.jamendo.com/audio", "file:///audio", "https://prod-1.storage.jamendo.com/audio?client_id=test-client-id"]) assert.equal(normalizeTrack(jamendoTrack({ audiodownload: url }), "test-client-id").downloadAllowed, false);
  assert.equal(ccLicense("http://creativecommons.org/licenses/by-nc-nd/3.0/").name, "CC BY-NC-ND 3.0");
  assert.equal(jamendoURL("https://localhost/private"), null);
});

test("missing and invalid keys are handled before leaking credentials or making repeated failed calls", async () => {
  for (const value of [undefined, "", "null", "undefined"]) {
    const api = client(async () => assert.fail("unexpected request"), { clientId: () => value });
    await assert.rejects(api.search("lofi"), (error) => error.code === "MISSING_KEY");
  }
  let count = 0;
  const api = client(async () => { count++; return response({ headers: { code: 5, status: "failed", error_message: "secret-client-id" }, results: [] }); });
  for (const term of ["lofi", "jazz"]) await assert.rejects(api.search(term), (error) => error.code === "INVALID_KEY" && !error.message.includes("secret"));
  assert.equal(count, 1);
});

for (const scenario of ["empty-results", "invalid-json", "invalid-response", "timeout", "http503", "http429"]) {
  test(`Jamendo handles ${scenario} without audio downloads`, async () => {
    const api = client(async (url) => {
      assert.equal(new URL(url).pathname, "/v3.0/tracks/");
      if (scenario === "empty-results") return response(success([]));
      if (scenario === "invalid-json") return response(Buffer.from("not json"));
      if (scenario === "invalid-response") return response({ headers: { code: 0, status: "success" }, results: {} });
      if (scenario === "timeout") { const error = new Error("internal secret details"); error.name = "TimeoutError"; throw error; }
      return response({}, scenario === "http503" ? 503 : 429, { "retry-after": "60" });
    });
    if (scenario === "empty-results") assert.deepEqual(await api.search("nome inexistente"), []);
    else await assert.rejects(api.search("instrumental"), (error) => error.code === ({ "invalid-json": "INVALID_RESPONSE", "invalid-response": "INVALID_RESPONSE", timeout: "TIMEOUT", http503: "UNAVAILABLE", http429: "RATE_LIMITED" })[scenario]);
  });
}

test("query validation, cache expiry, information by track ID and rate-limit backoff conserve calls", async () => {
  let time = 0; let count = 0;
  const api = client(async () => { count++; return response(success()); }, { now: () => time });
  for (const query of ["", " ", "https://example.com/song", "a".repeat(181)]) await assert.rejects(api.search(query));
  assert.equal(count, 0); await api.search("lofi"); time = 60_001; await api.search("LOFI"); assert.equal(count, 2);
  assert.equal((await api.info("12345")).id, "12345"); await assert.rejects(api.info("../secret"));
  let limitedCalls = 0;
  const limited = client(async () => { limitedCalls++; return response({}, 429, { "retry-after": "60" }); }, { now: () => time });
  for (const query of ["one", "two"]) await assert.rejects(limited.search(query), (error) => error.code === "RATE_LIMITED");
  assert.equal(limitedCalls, 1);
});

test("monthly usage survives restart and renews on a new month", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "pavuna-music-quota-")); t.after(() => rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, "usage.json"); let date = Date.UTC(2026, 11, 29);
  const first = createMusicUsage({ file, maximum: 2, now: () => date }); first.reserve();
  const second = createMusicUsage({ file, maximum: 2, now: () => date }); second.reserve(); assert.throws(() => second.reserve(), (error) => error.code === "RATE_LIMITED");
  date = Date.UTC(2027, 0, 1); assert.equal(second.reserve(), 1);
});
