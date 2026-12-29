import fs from "node:fs";
import { mkdtemp, rm, stat, open } from "node:fs/promises";
import path from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { TEMP_DIR } from "../config.js";
import { parsePublicURL, readLimitedBody, safeRequest } from "./httpMedia.js";
import { TikTokError as DrummerDuckError, tiktokMessages as messages, normalizeTikTokError, tiktokLog } from "./tiktokErrors.js";
import { createTikWMExtractor } from "./tikwm.js";
import { createProviderCircuit } from "./tiktokCircuit.js";
import { transcodeForWhatsApp } from "./tiktokTranscode.js";
export { TikTokError as DrummerDuckError } from "./tiktokErrors.js";

export const DRUMMERDUCK_BASE = "https://download-tktk-video.drummerduck.com/api";
const ORIGIN = new URL(DRUMMERDUCK_BASE).origin;
const hosts = new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"]);
const execute = promisify(execFile);

export function findTikTokURL(...texts) {
  for (const text of texts) {
    if (typeof text !== "string") continue;
    for (const match of text.matchAll(/https?:\/\/[^\s<>"'`]+/gi)) {
      try {
        const url = new URL(match[0].replace(/[)\]},.!;]+$/g, ""));
        if (url.protocol === "https:" && hosts.has(url.hostname) && !url.username && !url.password &&
          (!url.port || url.port === "443") && url.href.length <= 4096) {
          url.hash = "";
          return url.href;
        }
      } catch { /* Procura o próximo endereço no texto compartilhado. */ }
    }
  }
  throw new DrummerDuckError("INVALID_URL");
}

export function selectVideoVariants(data, maxBytes, { allowConversion = false } = {}) {
  const variants = [];
  for (const [index, media] of (Array.isArray(data?.media) ? data.media : []).entries()) {
    if (media?.type !== "video") continue;
    for (const variant of (Array.isArray(media.variants) ? media.variants : [])) {
      if (!variant || typeof variant.url !== "string") continue;
      try { parsePublicURL(variant.url); } catch { continue; }
      const container = String(variant.container || "").toLowerCase();
      const mime = String(variant.mimeType || "").split(";")[0].toLowerCase();
      if (container !== "mp4" && mime !== "video/mp4" && !/\.mp4(?:\?|$)/i.test(variant.url)) continue;
      if (!allowConversion && variant.codec && !/^(h264|avc1)/i.test(variant.codec)) continue;
      const size = Number(variant.size) || 0;
      if (size > maxBytes || size < 0) continue;
      variants.push({ ...variant, index, size });
    }
  }
  const area = (v) => Math.max(0, Number(v.width) || 0) * Math.max(0, Number(v.height) || 0);
  return variants.sort((a, b) => area(b) - area(a) ||
    (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0) ||
    Number(!!a.watermarked) - Number(!!b.watermarked) || b.size - a.size);
}

/** Valida estrutura MP4 e codecs sem recomprimir o vídeo. */
export async function validateMP4(file, { run = execute, signal } = {}) {
  const size = (await stat(file)).size;
  const handle = await open(file, "r");
  const atoms = new Set();
  try {
    let offset = 0;
    while (offset < size) {
      signal?.throwIfAborted();
      const header = Buffer.alloc(16);
      const { bytesRead } = await handle.read(header, 0, Math.min(16, size - offset), offset);
      if (bytesRead < 8) throw new DrummerDuckError("CORRUPT");
      let length = header.readUInt32BE(0);
      const type = header.toString("ascii", 4, 8);
      const minimum = length === 1 ? 16 : 8;
      if (length === 1) {
        if (bytesRead < 16 || header.readBigUInt64BE(8) > BigInt(Number.MAX_SAFE_INTEGER)) throw new DrummerDuckError("CORRUPT");
        length = Number(header.readBigUInt64BE(8));
      }
      if (length === 0) length = size - offset;
      if (length < minimum || offset + length > size) throw new DrummerDuckError("CORRUPT");
      atoms.add(type);
      offset += length;
    }
    if (!["ftyp", "moov", "mdat"].every((atom) => atoms.has(atom))) throw new DrummerDuckError("CORRUPT");
  } finally { await handle.close(); }
  try {
    const { stdout, stderr } = await run("ffprobe", ["-v", "error", "-protocol_whitelist", "file,pipe", "-count_frames", "-show_entries",
      "stream=codec_name,codec_type,nb_read_frames:format=duration", "-of", "json", file], { timeout: 20_000, maxBuffer: 128 * 1024, signal });
    const result = JSON.parse(stdout);
    const video = result.streams?.find((stream) => stream.codec_type === "video");
    if (stderr?.trim() || !video || !(Number(result.format?.duration) > 0) ||
      (video.nb_read_frames !== undefined && !(Number(video.nb_read_frames) > 0))) throw new Error("Invalid MP4");
    if (video.codec_name !== "h264" || result.streams.some((stream) => stream.codec_type === "audio" && stream.codec_name !== "aac")) {
      const error = new DrummerDuckError("CORRUPT"); error.incompatible = true; error.copyVideo = video.codec_name === "h264"; throw error;
    }
  } catch (error) { if (signal?.aborted) throw new DrummerDuckError("TIMEOUT"); if (error.incompatible) throw error; throw new DrummerDuckError("CORRUPT"); }
}

function secondsUntil(value, now) {
  if (!value) return 0;
  if (/^\d+(\.\d+)?$/.test(String(value))) return Math.max(0, Number(value) - now / 1000);
  return Math.max(0, (Date.parse(value) - now) / 1000) || 0;
}
function retrySeconds(headers, now) {
  const value = headers["retry-after"];
  return /^\d+(\.\d+)?$/.test(String(value)) ? Number(value) : secondsUntil(value, now);
}

/** Arquivos compartilhados somente enquanto houver solicitantes; nada persiste em cache. */
export function createDrummerDuckClient({ request = safeRequest, probe = validateMP4, wait = sleep,
  now = Date.now, apiKey = () => process.env.DRUMMERDUCK_API_KEY?.trim(),
  maxBytes = Math.min(100, Math.max(1, Number(process.env.DRUMMERDUCK_MAX_VIDEO_MB) || 64)) * 1024 * 1024,
  tempDirectory = TEMP_DIR, concurrency = 2, enableFallback = false,
  totalTimeoutMs = Math.min(180_000, Math.max(15_000, Number(process.env.PAVUNA_TIKTOK_TIMEOUT_SECONDS) * 1000 || 90_000)),
  cooldownMs = Math.max(10_000, Number(process.env.PAVUNA_TIKTOK_PRIMARY_RETRY_SECONDS) * 1000 || 120_000),
  failureThreshold = 3, log = () => {}, convert = transcodeForWhatsApp } = {}) {
  const inflight = new Map();
  const queue = [];
  let active = 0;
  let blockedUntil = 0;
  let limits = {};
  const circuit = createProviderCircuit({ now, threshold: failureThreshold, cooldownMs, log });
  const boundedRequest = (url, options = {}) => request(url, { ...options, signal: options.signal
    ? AbortSignal.any([options.signal, AbortSignal.timeout(options.timeoutMs || 30_000)])
    : AbortSignal.timeout(options.timeoutMs || 30_000) });
  const extractTikWM = createTikWMExtractor({ request: boundedRequest, now, wait, log });

  async function runQueued(task, signal) {
    signal?.throwIfAborted();
    if (active >= concurrency) {
      if (queue.length >= 20) throw new DrummerDuckError("BUSY");
      await new Promise((resolve, reject) => {
        const waiter = { resolve: () => { signal?.removeEventListener("abort", abort); resolve(); } };
        const abort = () => { const index = queue.indexOf(waiter); if (index !== -1) queue.splice(index, 1); reject(signal.reason); };
        signal?.addEventListener("abort", abort, { once: true }); queue.push(waiter);
      });
    } else { active++; }
    try { return await task(); }
    finally { const next = queue.shift(); if (next) next.resolve(); else active--; }
  }
  function monitor(headers) {
    limits = {
      limit: headers["x-ratelimit-limit"] ?? limits.limit,
      remaining: headers["x-ratelimit-remaining"] ?? limits.remaining,
      reset: headers["x-ratelimit-reset"] ?? limits.reset,
      retryAfter: headers["retry-after"],
    };
    if (headers["x-ratelimit-remaining"] === "0") {
      blockedUntil = Math.max(blockedUntil, now() + secondsUntil(headers["x-ratelimit-reset"], now()) * 1000);
    }
  }
  async function retry(operation, maximum = 3, signal) {
    for (let attempt = 0; attempt < maximum; attempt++) {
      try { return await operation(); }
      catch (error) {
        const failure = signal?.aborted ? new DrummerDuckError("TIMEOUT") : normalizeTikTokError(error);
        if (signal?.aborted || !["UPSTREAM_ERROR", "TIMEOUT", "RATE_LIMITED"].includes(failure.code) || attempt === maximum - 1 || failure.retryAfter > 5) throw failure;
        await wait(Math.max(500 * (attempt + 1), failure.retryAfter * 1000), undefined, { signal });
      }
    }
  }
  async function apiRequest(url, options = {}) {
    const remaining = (blockedUntil - now()) / 1000;
    if (remaining > 0) throw new DrummerDuckError("RATE_LIMITED", remaining);
    const value = apiKey();
    const key = typeof value === "string" && value.trim() && !["undefined", "null"].includes(value.trim().toLowerCase()) ? value.trim() : "";
    const started = now();
    const response = await boundedRequest(url, { ...options, authorizationOrigin: ORIGIN,
      headers: { ...options.headers, ...(key ? { Authorization: `Bearer ${key}` } : {}) } });
    monitor(response.headers);
    log("Resposta da API", { provider: "DrummerDuck", stage: url.includes("/extract") ? "extract" : "fallback-download", httpStatus: response.status, ms: now() - started });
    return response;
  }
  function statusError(response, isApi = true) {
    const { status, headers } = response;
    if (status >= 200 && status < 300) return null;
    response.body.destroy();
    if (status === 429) {
      const delay = retrySeconds(headers, now()) || secondsUntil(headers["x-ratelimit-reset"], now()) || 60;
      if (isApi) blockedUntil = Math.max(blockedUntil, now() + delay * 1000);
      return new DrummerDuckError("RATE_LIMITED", delay);
    }
    return new DrummerDuckError(status === 404 ? "NOT_FOUND" : [401, 403, 410].includes(status) ? "EXPIRED" : "UPSTREAM_ERROR", 0, { httpStatus: status });
  }
  async function extract(url, signal) {
    return retry(async () => {
      const response = await apiRequest(`${DRUMMERDUCK_BASE}/extract`, {
        method: "POST", timeoutMs: 20_000, signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ url }),
      });
      const failure = statusError(response);
      if (failure) throw failure;
      let result;
      try { result = JSON.parse((await readLimitedBody(response, 1024 * 1024)).toString("utf8")); }
      catch (error) { throw normalizeTikTokError(error, { technical: "INVALID_JSON" }); }
      if (result?.ok !== true) {
        const code = Object.hasOwn(messages, result?.error?.code) ? result.error.code : "UPSTREAM_ERROR";
        throw new DrummerDuckError(code, code === "RATE_LIMITED" ? retrySeconds(response.headers, now()) || 60 : 0,
          { technical: /^[A-Z0-9_]{1,48}$/.test(result?.error?.code) ? result.error.code : "API_ERROR" });
      }
      return result.data;
    }, enableFallback ? 1 : 3, signal);
  }
  async function downloadFile(url, file, isApi = false, signal, provider = "DrummerDuck") {
    return retry(async () => {
      const response = isApi ? await apiRequest(url, { timeoutMs: 45_000, signal }) : await boundedRequest(url, { timeoutMs: 45_000, signal });
      log("Resposta da midia", { provider, stage: "download", httpStatus: response.status });
      const failure = statusError(response, isApi);
      if (failure) throw failure;
      const mime = String(response.headers["content-type"] || "").split(";")[0].toLowerCase();
      if (!["", "video/mp4", "application/mp4", "application/octet-stream", "binary/octet-stream"].includes(mime)) {
        response.body.destroy(); throw new DrummerDuckError("CORRUPT");
      }
      if (Number(response.headers["content-length"]) > maxBytes) {
        response.body.destroy(); throw new DrummerDuckError("SIZE_LIMIT");
      }
      let bytes = 0;
      const bound = new Transform({ transform(chunk, encoding, callback) {
        bytes += chunk.length;
        callback(bytes > maxBytes ? new DrummerDuckError("SIZE_LIMIT") : null, chunk);
      } });
      await pipeline(response.body, bound, fs.createWriteStream(file, { mode: 0o600 }));
      if (bytes < 32 || (Number(response.headers["content-length"]) && bytes !== Number(response.headers["content-length"]))) throw new DrummerDuckError("CORRUPT");
      try { await probe(file, { signal }); }
      catch (error) {
        if (!error.incompatible || typeof convert !== "function") throw error;
        log("Convertendo codec para WhatsApp", { provider, stage: "conversion" });
        await convert(file, { signal, maxBytes, copyVideo: error.copyVideo }); await probe(file, { signal });
      }
      log("Download concluido", { provider, stage: "validation", bytes: (await stat(file)).size });
      return file;
    }, enableFallback ? 2 : 3, signal);
  }
  async function tryVariants(variants, file, signal, provider) {
    let last;
    for (const variant of variants) {
      signal?.throwIfAborted();
      log("Qualidade selecionada", { provider, stage: "download", quality: variant.quality });
      try { await downloadFile(variant.url, file, false, signal, provider); return null; }
      catch (error) {
        last = normalizeTikTokError(error, { provider, stage: "download" });
        log("Falha na variante", last);
        if (signal?.aborted || last.code === "RATE_LIMITED") throw last;
      }
    }
    return last;
  }
  async function preparePrimary(url, file, signal) {
    let data;
    try { data = await extract(url, signal); }
    catch (error) { throw normalizeTikTokError(error, { provider: "DrummerDuck", stage: "extract" }); }
    const variants = selectVideoVariants(data, maxBytes, { allowConversion: true });
    if (!variants.length) {
      const oversized = data?.media?.some((media) => media?.type === "video" && media.variants?.some((v) => Number(v.size) > maxBytes));
      throw new DrummerDuckError(oversized ? "SIZE_LIMIT" : "NO_MEDIA", 0, { provider: "DrummerDuck", stage: "selection" });
    }
    const lastError = await tryVariants(variants, file, signal, "DrummerDuck");
    if (!lastError) return;
    const best = variants[0];
    const parameters = new URLSearchParams({ url, n: String(best.index) });
    if (typeof best.quality === "string") parameters.set("quality", best.quality);
    try { await downloadFile(`${DRUMMERDUCK_BASE}/download?${parameters}`, file, true, signal); }
    catch (error) { throw error.code === "UPSTREAM_ERROR" && lastError ? lastError : normalizeTikTokError(error, { provider: "DrummerDuck", stage: "fallback-download" }); }
  }
  async function prepare(url, signal) {
    signal?.throwIfAborted();
    await fs.promises.mkdir(tempDirectory, { recursive: true });
    const directory = await mkdtemp(path.join(tempDirectory, "tiktok-"));
    const file = path.join(directory, "video.mp4");
    try {
      if (!enableFallback || circuit.allow()) {
        log("Consultando API principal", { provider: "DrummerDuck", stage: "extract" });
        try { await preparePrimary(url, file, signal); circuit.success(); return { file, directory }; }
        catch (error) {
          const failure = normalizeTikTokError(error, { provider: "DrummerDuck", stage: "extract" });
          circuit.failure(failure); log("Falha da API principal", failure);
          if (!enableFallback || signal?.aborted || ["INVALID_URL", "NOT_FOUND", "PROTECTED"].includes(failure.code)) throw failure;
        }
      } else { log("API principal temporariamente em pausa", { provider: "DrummerDuck", stage: "circuit" }); }
      signal?.throwIfAborted();
      log("Alternando para reserva", { provider: "TikWM", stage: "extract" });
      const all = await extractTikWM(url, signal);
      const variants = all.filter((variant) => variant.size <= maxBytes && variant.size >= 0);
      if (!variants.length) throw new DrummerDuckError("SIZE_LIMIT", 0, { provider: "TikWM", stage: "selection" });
      const failure = await tryVariants(variants, file, signal, "TikWM");
      if (failure) throw failure;
      log("Reserva concluida com sucesso", { provider: "TikWM" });
      return { file, directory };
    } catch (error) { await rm(directory, { recursive: true, force: true }); throw error; }
  }
  return {
    getRateLimit: () => ({ ...limits }),
    getCircuitState: () => circuit.state(),
    async withVideo(input, consumer) {
      const url = findTikTokURL(input);
      const parsed = new URL(url);
      const videoId = /\/video\/(\d+)/.exec(parsed.pathname)?.[1];
      const identity = videoId ? `video:${videoId}` : ["vt.tiktok.com", "vm.tiktok.com"].includes(parsed.hostname) ? `${parsed.origin}${parsed.pathname}` : url;
      let entry = inflight.get(identity);
      if (!entry) {
        log("Iniciando extracao", { stage: "queue" });
        const signal = AbortSignal.timeout(totalTimeoutMs);
        entry = { users: 0, promise: runQueued(() => prepare(url, signal), signal).catch((error) => { throw normalizeTikTokError(error, { stage: "download" }); }) };
        inflight.set(identity, entry);
      }
      entry.users++;
      try { const { file } = await entry.promise; return await consumer(file); }
      finally {
        if (--entry.users === 0) {
          inflight.delete(identity);
          const resource = await entry.promise.catch(() => null);
          if (resource) await rm(resource.directory, { recursive: true, force: true });
        }
      }
    },
  };
}
export const createTikTokDownloader = (options = {}) => createDrummerDuckClient({ ...options, enableFallback: true });
export const drummerDuck = createTikTokDownloader({ log: tiktokLog });
export const tiktokDownloader = drummerDuck;
