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

export const DRUMMERDUCK_BASE = "https://download-tktk-video.drummerduck.com/api";
const ORIGIN = new URL(DRUMMERDUCK_BASE).origin;
const hosts = new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"]);
const execute = promisify(execFile);
const messages = {
  INVALID_URL: "O link não é do TikTok! Envie um link válido ou responda à mensagem que contém o link.",
  NOT_FOUND: "Esse vídeo não foi encontrado. Ele pode ter sido removido.",
  NO_MEDIA: "Nenhum vídeo compatível encontrado nesse link!",
  PROTECTED: "Esse vídeo está privado ou protegido. Só consigo baixar vídeos públicos.",
  RATE_LIMITED: "O limite de downloads foi atingido. Aguarde um pouco e tente novamente.",
  UPSTREAM_ERROR: "O serviço de download está indisponível agora. Tente novamente mais tarde.",
  TIMEOUT: "O download demorou demais. Tente novamente em instantes.",
  SIZE_LIMIT: "O vídeo ultrapassa o limite de envio, mesmo nas qualidades disponíveis.",
  CORRUPT: "O serviço retornou um vídeo inválido. Tente outro link ou tente mais tarde.",
  EXPIRED: "O endereço do vídeo expirou ou está indisponível. Tente novamente.",
  BUSY: "Já existem muitos downloads em andamento. Tente novamente em instantes.",
};
export class DrummerDuckError extends Error {
  constructor(code, retryAfter = 0) { super(messages[code] || messages.UPSTREAM_ERROR); this.code = code; this.retryAfter = retryAfter; }
}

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

export function selectVideoVariants(data, maxBytes) {
  const variants = [];
  for (const [index, media] of (Array.isArray(data?.media) ? data.media : []).entries()) {
    if (media?.type !== "video") continue;
    for (const variant of (Array.isArray(media.variants) ? media.variants : [])) {
      if (!variant || typeof variant.url !== "string") continue;
      try { parsePublicURL(variant.url); } catch { continue; }
      const container = String(variant.container || "").toLowerCase();
      const mime = String(variant.mimeType || "").split(";")[0].toLowerCase();
      if (container !== "mp4" && mime !== "video/mp4" && !/\.mp4(?:\?|$)/i.test(variant.url)) continue;
      if (variant.codec && !/^(h264|avc1)/i.test(variant.codec)) continue;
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
export async function validateMP4(file, { run = execute } = {}) {
  const size = (await stat(file)).size;
  const handle = await open(file, "r");
  const atoms = new Set();
  try {
    let offset = 0;
    while (offset < size) {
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
    const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries",
      "stream=codec_name,codec_type:format=duration", "-of", "json", file], { timeout: 20_000, maxBuffer: 128 * 1024 });
    const result = JSON.parse(stdout);
    if (!result.streams?.some((stream) => stream.codec_type === "video" && stream.codec_name === "h264") ||
        result.streams.some((stream) => stream.codec_type === "audio" && !["aac", "mp3"].includes(stream.codec_name)) ||
        !(Number(result.format?.duration) > 0)) throw new Error("Invalid MP4");
  } catch { throw new DrummerDuckError("CORRUPT"); }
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
  tempDirectory = TEMP_DIR, concurrency = 2 } = {}) {
  const inflight = new Map();
  const queue = [];
  let active = 0;
  let blockedUntil = 0;
  let limits = {};

  async function runQueued(task) {
    if (active >= concurrency) {
      if (queue.length >= 20) throw new DrummerDuckError("BUSY");
      await new Promise((resolve) => queue.push(resolve));
    } else { active++; }
    try { return await task(); }
    finally { const next = queue.shift(); if (next) next(); else active--; }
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
  async function retry(operation) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try { return await operation(); }
      catch (error) {
        const failure = error instanceof DrummerDuckError ? error :
          new DrummerDuckError(["AbortError", "TimeoutError"].includes(error.name) ? "TIMEOUT" : "UPSTREAM_ERROR");
        if (!["UPSTREAM_ERROR", "TIMEOUT", "RATE_LIMITED"].includes(failure.code) || attempt === 2 || failure.retryAfter > 5) throw failure;
        await wait(Math.max(500 * (attempt + 1), failure.retryAfter * 1000));
      }
    }
  }
  async function apiRequest(url, options = {}) {
    const remaining = (blockedUntil - now()) / 1000;
    if (remaining > 0) throw new DrummerDuckError("RATE_LIMITED", remaining);
    const key = apiKey();
    const response = await request(url, { ...options, authorizationOrigin: ORIGIN,
      headers: { ...options.headers, ...(key ? { Authorization: `Bearer ${key}` } : {}) } });
    monitor(response.headers);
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
    return new DrummerDuckError(status === 404 ? "NOT_FOUND" : [401, 403, 410].includes(status) ? "EXPIRED" : "UPSTREAM_ERROR");
  }
  async function extract(url) {
    return retry(async () => {
      const response = await apiRequest(`${DRUMMERDUCK_BASE}/extract`, {
        method: "POST", timeoutMs: 30_000, headers: { "content-type": "application/json" }, body: JSON.stringify({ url }),
      });
      const failure = statusError(response);
      if (failure) throw failure;
      let result;
      try { result = JSON.parse((await readLimitedBody(response, 1024 * 1024)).toString("utf8")); }
      catch { throw new DrummerDuckError("UPSTREAM_ERROR"); }
      if (result?.ok !== true) {
        const code = Object.hasOwn(messages, result?.error?.code) ? result.error.code : "UPSTREAM_ERROR";
        throw new DrummerDuckError(code, code === "RATE_LIMITED" ? retrySeconds(response.headers, now()) || 60 : 0);
      }
      return result.data;
    });
  }
  async function downloadFile(url, file, isApi = false) {
    return retry(async () => {
      const response = isApi ? await apiRequest(url, { timeoutMs: 120_000 }) : await request(url, { timeoutMs: 120_000 });
      const failure = statusError(response, isApi);
      if (failure) throw failure;
      const mime = String(response.headers["content-type"] || "").split(";")[0].toLowerCase();
      if (!["video/mp4", "application/mp4", "application/octet-stream", "binary/octet-stream"].includes(mime)) {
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
      await probe(file);
      return file;
    });
  }
  async function prepare(url) {
    await fs.promises.mkdir(tempDirectory, { recursive: true });
    const directory = await mkdtemp(path.join(tempDirectory, "tiktok-"));
    const file = path.join(directory, "video.mp4");
    try {
      const data = await extract(url);
      const variants = selectVideoVariants(data, maxBytes);
      if (!variants.length) {
        const oversized = data?.media?.some((media) => media?.type === "video" && media.variants?.some((v) => Number(v.size) > maxBytes));
        throw new DrummerDuckError(oversized ? "SIZE_LIMIT" : "NO_MEDIA");
      }
      let lastError;
      for (const variant of variants) {
        try { await downloadFile(variant.url, file); return { file, directory }; }
        catch (error) {
          lastError = error;
          if (error.code === "RATE_LIMITED") throw error;
        }
      }
      const best = variants[0];
      const parameters = new URLSearchParams({ url, n: String(best.index) });
      if (typeof best.quality === "string") parameters.set("quality", best.quality);
      try { await downloadFile(`${DRUMMERDUCK_BASE}/download?${parameters}`, file, true); return { file, directory }; }
      catch (error) { throw error.code === "UPSTREAM_ERROR" && lastError ? lastError : error; }
    } catch (error) { await rm(directory, { recursive: true, force: true }); throw error; }
  }
  return {
    getRateLimit: () => ({ ...limits }),
    async withVideo(input, consumer) {
      const url = findTikTokURL(input);
      let entry = inflight.get(url);
      if (!entry) {
        entry = { users: 0, promise: runQueued(() => prepare(url)) };
        inflight.set(url, entry);
      }
      entry.users++;
      try { const { file } = await entry.promise; return await consumer(file); }
      finally {
        if (--entry.users === 0) {
          inflight.delete(url);
          const resource = await entry.promise.catch(() => null);
          if (resource) await rm(resource.directory, { recursive: true, force: true });
        }
      }
    },
  };
}
export const drummerDuck = createDrummerDuckClient();
