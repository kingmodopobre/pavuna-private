import { setTimeout as sleep } from "node:timers/promises";
import { readLimitedBody, parsePublicURL } from "./httpMedia.js";
import { TikTokError, normalizeTikTokError } from "./tiktokErrors.js";

export function createTikWMExtractor({ request, now = Date.now, wait = sleep, log = () => {} }) {
  let nextAt = 0; let blockedUntil = 0; let chain = Promise.resolve();
  return async (url, signal) => {
    const job = chain.then(async () => {
      if (blockedUntil > now()) throw new TikTokError("RATE_LIMITED", (blockedUntil - now()) / 1000, { provider: "TikWM", stage: "extract" });
      if (nextAt > now()) await wait(nextAt - now(), undefined, { signal });
      signal?.throwIfAborted(); nextAt = now() + 1100;
      const started = now();
      try {
        const params = new URLSearchParams({ url, hd: "1" });
        const response = await request(`https://www.tikwm.com/api/?${params}`, { timeoutMs: 15_000, signal });
        log("Resposta da API", { provider: "TikWM", stage: "extract", httpStatus: response.status, ms: now() - started });
        const remaining = response.headers["x-ratelimit-remaining"] ?? response.headers["x-rate-limit-remaining"];
        if (String(remaining) === "0") {
          const raw = response.headers["x-ratelimit-reset"] ?? response.headers["x-rate-limit-reset"];
          const reset = /^\d+$/.test(String(raw)) ? Number(raw) * (Number(raw) > 1e12 ? 1 : 1000) : Date.parse(raw);
          blockedUntil = Math.max(now() + 1100, reset || now() + 60_000);
        }
        if (response.status !== 200) {
          response.body.destroy();
          const delay = Number(response.headers["retry-after"]) || Math.max(0, (Date.parse(response.headers["retry-after"]) - now()) / 1000) || 60;
          if (response.status === 429) blockedUntil = now() + delay * 1000;
          throw new TikTokError(response.status === 429 ? "RATE_LIMITED" : [401, 403].includes(response.status) ? "PROTECTED" : response.status === 404 ? "NOT_FOUND" : "UPSTREAM_ERROR", response.status === 429 ? delay : 0,
            { httpStatus: response.status, provider: "TikWM", stage: "extract" });
        }
        const result = JSON.parse((await readLimitedBody(response, 1024 * 1024)).toString("utf8"));
        if (result?.code !== 0 || !result.data || typeof result.data !== "object") {
          const message = String(result?.msg || "");
          const code = /private|protected|privad/i.test(message) ? "PROTECTED" : /not found|deleted|removed/i.test(message) ? "NOT_FOUND" : /rate|too many|limit/i.test(message) ? "RATE_LIMITED" : "UPSTREAM_ERROR";
          if (code === "RATE_LIMITED") blockedUntil = now() + 60_000;
          throw new TikTokError(code, code === "RATE_LIMITED" ? 60 : 0, { provider: "TikWM", stage: "extract" });
        }
        const data = result.data;
        if ([true, 1, "1", "true"].includes(data.is_private) || [true, 1, "1", "true"].includes(data.private) || /private|protected/i.test(String(result.msg || ""))) throw new TikTokError("PROTECTED");
        const used = new Set(); const variants = [];
        for (const [field, quality, sizeField] of [["hdplay", "HD", "hd_size"], ["play", "normal", "size"]]) {
          if (typeof data[field] !== "string" || !data[field]) continue;
          try {
            const address = parsePublicURL(new URL(data[field], "https://www.tikwm.com/")).href;
            if (used.has(address)) continue;
            used.add(address); variants.push({ url: address, quality, container: "mp4", size: Number(data[sizeField]) || 0 });
          } catch { /* Ignora a URL inválida sem consultar hosts internos. */ }
        }
        if (!variants.length) throw new TikTokError("NO_MEDIA", 0, { provider: "TikWM", stage: "extract" });
        return variants;
      } catch (error) { throw normalizeTikTokError(error, { provider: "TikWM", stage: "extract" }); }
    });
    chain = job.catch(() => {});
    if (!signal) return job;
    return new Promise((resolve, reject) => {
      const abort = () => reject(signal.reason);
      if (signal.aborted) abort(); else signal.addEventListener("abort", abort, { once: true });
      job.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
    });
  };
}
