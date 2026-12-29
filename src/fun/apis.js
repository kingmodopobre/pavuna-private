import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { DATABASE_DIR } from "../config.js";
import { readLimitedBody, safeRequest } from "../services/httpMedia.js";
import { digest, normalize } from "./content.js";

export const USER_AGENT = "Pavuna Private (https://github.com/kingmodopobre/pavuna-private)";
export function createWindowLimiter({ limit = 5, windowMs = 5000, now = Date.now, wait = sleep } = {}) {
  const starts = [];
  let chain = Promise.resolve(); let pending = 0;
  return async (task) => {
    if (pending >= 20) throw new Error("BUSY");
    pending++;
    const result = chain.then(async () => {
      while (starts.length && starts[0] <= now() - windowMs) starts.shift();
      if (starts.length >= limit) {
        await wait(Math.max(1, starts[0] + windowMs - now()));
        while (starts.length && starts[0] <= now() - windowMs) starts.shift();
      }
      starts.push(now()); return task();
    });
    chain = result.catch(() => {});
    try { return await result; } finally { pending--; }
  };
}
export async function fetchJSON(url, { request = safeRequest, ...options } = {}) {
  const { onHeaders, ...settings } = options;
  const response = await request(url, { timeoutMs: 10_000, ...settings, headers: { "User-Agent": USER_AGENT, ...settings.headers } });
  onHeaders?.(response.headers);
  if (response.status !== 200) {
    response.body.destroy();
    const error = new Error("API_UNAVAILABLE");
    error.httpStatus = response.status;
    error.retryAfter = Math.max(0, Number(response.headers["retry-after"]) || (Date.parse(response.headers["x-rate-limit-reset"]) - Date.now()) / 1000 || 0);
    throw error;
  }
  return JSON.parse((await readLimitedBody(response, 64 * 1024)).toString("utf8"));
}

export function acceptablePortuguese(text) {
  if (typeof text !== "string" || text.length < 8 || text.length > 600 || /https?:|@|\d{6,}/i.test(text)) return false;
  const plain = ` ${normalizeWords(text)} `;
  if (/tir\w*\s+.*roup|\b(matar|morrer|morte|arma|alcool|drogas|fumar|cpf|salario|renda|cartao|segredo)\b/.test(plain)) return false;
  if (/(\bsex\w*|\bnud\w*|\bporn\w*|\bkill\w*|\bsuicid\w*|\bdrug\w*|\balcool\w*|\balcohol\w*|\bweapon\w*|\bdrink\w*|\bpassword\w*|\bsenha\w*|\bendereco\w*|\btelefone\w*|\bpelad\w*|\bbeij\w*|\bagredi\w*|\bhumilh\w*|\bburro\w*|\bcorpo\w*|\bbeleza\w*|\bdespir\w*|\bperigos\w*)/i.test(plain)) return false;
  const pt = plain.match(/\b(voce|qual|quem|uma|um|seu|sua|nunca|para|mais|menos|fazer|nao|com|que|de|eu|ja|foi|na|nas|no|nos|pelo|por|em|quantas|quantos|preferiria|prefere|escreva|conte|descreva)\b/g)?.length || 0;
  const en = plain.match(/\b(what|would|rather|your|you|have|ever|who|which|the|never|should|with)\b/g)?.length || 0;
  return pt >= 2 && en === 0;
}
function normalizeWords(text) { return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(); }

export function createSocialAPI({ request = safeRequest, translateFile = path.join(DATABASE_DIR, "brincadeiras-traducoes.json"),
  limit = createWindowLimiter(), now = Date.now } = {}) {
  let blockedUntil = 0;
  let cache;
  try { cache = JSON.parse(fs.readFileSync(translateFile, "utf8")); }
  catch { cache = { entries: {}, day: "", characters: 0 }; }
  if (!cache?.entries || typeof cache.entries !== "object") cache = { entries: {}, day: "", characters: 0 };
  function persist() {
    fs.mkdirSync(path.dirname(translateFile), { recursive: true });
    const temporary = `${translateFile}.${randomUUID()}.tmp`;
    try { fs.writeFileSync(temporary, JSON.stringify(cache), { mode: 0o600 }); fs.renameSync(temporary, translateFile); }
    finally { fs.rmSync(temporary, { force: true }); }
  }
  async function translate(text) {
    if (acceptablePortuguese(text)) return text;
    if (typeof text !== "string" || Buffer.byteLength(text, "utf8") > 500) return null;
    const key = digest(text);
    if (cache.entries[key]?.expires > now()) return cache.entries[key].text;
    const day = new Date(now()).toISOString().slice(0, 10);
    if (cache.day !== day) { cache.day = day; cache.characters = 0; }
    if (cache.characters + text.length > 4500) return null;
    cache.characters += text.length; persist();
    const params = new URLSearchParams({ q: text, langpair: "en|pt-BR" });
    const result = await fetchJSON(`https://api.mymemory.translated.net/get?${params}`, { request });
    const translation = result.responseData?.translatedText?.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
    if (Number(result.responseStatus) !== 200 || result.quotaFinished || !acceptablePortuguese(translation)) return null;
    for (const [id, entry] of Object.entries(cache.entries)) if (entry.expires <= now()) delete cache.entries[id];
    while (Object.keys(cache.entries).length >= 1000) delete cache.entries[Object.keys(cache.entries)[0]];
    cache.entries[key] = { text: translation, expires: now() + 30 * 86400_000 }; persist();
    return translation;
  }
  const routes = { truth: "v1/truth", dare: "api/dare", wyr: "api/wyr", nhie: "api/nhie", paranoia: "api/paranoia" };
  return {
    translate,
    async question(type) {
      try {
        if (blockedUntil > now() || !routes[type]) return null;
        const result = await limit(() => fetchJSON(`https://api.truthordarebot.xyz/${routes[type]}?rating=pg`, { request }));
        if (result.rating?.toUpperCase() !== "PG" || typeof result.question !== "string") return null;
        // Fonte externa não recebe identificadores ou mensagens dos participantes.
        if (/\b(sex\w*|naked|nude|kill|suicide|alcohol|drink|drug|private|password|address|nudes|kiss|slap|punch|hurt)\b/i.test(result.question)) return null;
        const text = await translate(result.question);
        if (!acceptablePortuguese(text)) return null;
        // Desafios externos ficam limitados a ações textuais, sem coerção física.
        if (type === "dare" && !/^(escreva|digite|descreva|conte|invente|liste)\b/i.test(text)) return null;
        if (type === "wyr") {
          const split = text.replace(/^voce\s+prefere\s*/i, "").replace(/^você\s+prefere\s*/i, "").replace(/\?$/, "").split(/\s+ou\s+/i);
          if (split.length !== 2 || split.some((part) => part.length < 2 || part.length > 80)) return null;
          return { question: text, options: split };
        }
        return text;
      } catch (error) { blockedUntil = now() + Math.max(15_000, (error.retryAfter || 0) * 1000); return null; }
    },
  };
}
export const socialAPI = createSocialAPI();
