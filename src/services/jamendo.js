import { safeRequest, readLimitedBody } from "./httpMedia.js";
import { normalizeSearch, normalizeTrack, rankTracks } from "../music/metadata.js";
import { createMusicUsage } from "../music/usage.js";
import { MusicError } from "../music/errors.js";
import { readDelivery } from "../music/device.js";

const deliveredClientId = readDelivery();
const configuredClientId = () => process.env.JAMENDO_CLIENT_ID?.trim() || deliveredClientId;

export function validateMusicSearch(value) {
  const query = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (!query) throw new MusicError("EMPTY_SEARCH");
  if (query.length > 180 || /https?:|www\.|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/i.test(query)) throw new MusicError("INVALID_SEARCH");
  return query;
}
export function createJamendoClient({ request = safeRequest, clientId = configuredClientId,
  usage = createMusicUsage(), now = Date.now, cacheMs = 60_000, concurrency = 2 } = {}) {
  const cache = new Map(); const inflight = new Map(); const queue = [];
  let active = 0; let blockedUntil = 0; let invalidKey = null;
  function key() {
    const value = clientId();
    if (typeof value !== "string" || !value.trim() || ["undefined", "null"].includes(value.trim().toLowerCase())) throw new MusicError("MISSING_KEY");
    if (!/^[a-zA-Z0-9_-]{3,128}$/.test(value.trim())) throw new MusicError("INVALID_KEY");
    return value.trim();
  }
  async function queued(task, signal) {
    signal.throwIfAborted();
    if (active >= concurrency) {
      if (queue.length >= 20) throw new MusicError("BUSY");
      await new Promise((resolve, reject) => {
        const abort = () => { const index = queue.indexOf(entry); if (index !== -1) queue.splice(index, 1); reject(signal.reason); };
        const entry = () => { signal.removeEventListener("abort", abort); resolve(); };
        signal.addEventListener("abort", abort, { once: true }); queue.push(entry);
      });
    } else active++;
    try { signal.throwIfAborted(); return await task(); }
    finally { const next = queue.shift(); if (next) next(); else active--; }
  }
  async function lookup(params, cacheKey, credential, query) {
    for (const [id, value] of cache) if (value.expires <= now()) cache.delete(id);
    if (cache.get(cacheKey)?.expires > now()) return structuredClone(cache.get(cacheKey).tracks);
    if (inflight.has(cacheKey)) return structuredClone(await inflight.get(cacheKey));
    if (invalidKey === credential) throw new MusicError("INVALID_KEY");
    if (blockedUntil > now()) throw new MusicError("RATE_LIMITED");
    const signal = AbortSignal.timeout(15_000);
    const pending = queued(async () => {
      usage.reserve();
      const response = await request(`https://api.jamendo.com/v3.0/tracks/?${params}`, {
        signal, timeoutMs: 15_000, allowedOrigins: ["https://api.jamendo.com"], headers: { accept: "application/json", "User-Agent": "Pavuna Private (https://github.com/kingmodopobre/pavuna-private)" },
      });
      if (response.status !== 200) {
        response.body.destroy();
        if (response.status === 429) {
          const delay = Number(response.headers["retry-after"]) || (Date.parse(response.headers["retry-after"]) - now()) / 1000 || 60;
          blockedUntil = now() + Math.max(1, delay) * 1000; throw new MusicError("RATE_LIMITED", { httpStatus: 429 });
        }
        if ([401, 403].includes(response.status)) { invalidKey = credential; throw new MusicError("INVALID_KEY", { httpStatus: response.status }); }
        throw new MusicError("UNAVAILABLE", { httpStatus: response.status });
      }
      const mime = String(response.headers["content-type"] || "").split(";")[0];
      if (mime && mime !== "application/json") { response.body.destroy(); throw new MusicError("INVALID_RESPONSE"); }
      let result;
      try { result = JSON.parse((await readLimitedBody(response, 1024 * 1024)).toString("utf8")); }
      catch (error) { if (signal.aborted) throw error; throw new MusicError("INVALID_RESPONSE"); }
      if (!result?.headers || Number(result.headers.code) !== 0 || !["success", "succeed"].includes(result.headers.status) || !Array.isArray(result.results)) {
        const apiCode = Number(result?.headers?.code);
        if (apiCode === 5 || apiCode === 11) { invalidKey = credential; throw new MusicError("INVALID_KEY", { apiCode }); }
        if (apiCode === 6) { blockedUntil = now() + 60_000; throw new MusicError("RATE_LIMITED", { apiCode }); }
        throw new MusicError("INVALID_RESPONSE", { apiCode: Number.isFinite(apiCode) ? apiCode : "invalid" });
      }
      const tracks = rankTracks(result.results.slice(0, 10).map((track) => normalizeTrack(track, credential)).filter(Boolean), query);
      if (cache.size >= 200) cache.delete(cache.keys().next().value);
      cache.set(cacheKey, { tracks, expires: now() + cacheMs }); return tracks;
    }, signal).catch((error) => {
      if (signal.aborted || ["AbortError", "TimeoutError"].includes(error.name)) throw new MusicError("TIMEOUT");
      if (error instanceof MusicError) throw error;
      throw new MusicError("UNAVAILABLE", { stage: "request" });
    });
    inflight.set(cacheKey, pending);
    try { return structuredClone(await pending); }
    finally { inflight.delete(cacheKey); }
  }
  function parameters(credential) {
    return new URLSearchParams({ client_id: credential, format: "json", limit: "10", order: "relevance", audioformat: "mp32", audiodlformat: "mp32", include: "licenses", type: "single albumtrack", imagesize: "300" });
  }
  return {
    async search(value) {
      const query = validateMusicSearch(value); const credential = key(); const params = parameters(credential); params.set("search", query);
      if (normalizeSearch(query) === "instrumental") params.set("vocalinstrumental", "instrumental");
      return lookup(params, `${credential}:search:${normalizeSearch(query)}`, credential, query);
    },
    async info(id) {
      if (!/^\d{1,15}$/.test(String(id))) throw new MusicError("NOT_FOUND");
      const credential = key(); const params = parameters(credential); params.set("id", String(id));
      return (await lookup(params, `${credential}:track:${id}`, credential, ""))[0] || null;
    },
  };
}
export const jamendo = createJamendoClient();
