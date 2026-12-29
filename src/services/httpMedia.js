import https from "node:https";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

const blocked = new BlockList();
for (const [ip, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.168.0.0", 16], ["192.88.99.0", 24], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 3],
]) blocked.addSubnet(ip, prefix, "ipv4");
for (const [ip, prefix] of [["2001:db8::", 32], ["2001::", 23], ["2002::", 16], ["3fff::", 20]]) {
  blocked.addSubnet(ip, prefix, "ipv6");
}
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");

export function isPublicAddress(address) {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  return family === 6 && publicV6.check(address, "ipv6") && !blocked.check(address, "ipv6");
}

export function parsePublicURL(value) {
  const url = new URL(value);
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443") ||
      hostname === "localhost" || hostname.endsWith(".localhost") ||
      (isIP(hostname) && !isPublicAddress(hostname))) {
    throw new Error("UNSAFE_URL");
  }
  return url;
}

/** HTTPS com DNS validado e fixado na conexão; redirects são revalidados. */
export async function safeRequest(value, options = {}) {
  const { method = "GET", headers = {}, body, timeoutMs = 30_000,
    signal = AbortSignal.timeout(timeoutMs), authorizationOrigin, allowedOrigins, resolve = lookup } = options;
  let url = parsePublicURL(value);
  for (let redirects = 0; redirects <= 4; redirects++) {
    signal.throwIfAborted();
    if (allowedOrigins && !allowedOrigins.includes(url.origin)) throw new Error("UNSAFE_REDIRECT_ORIGIN");
    const hostname = url.hostname.replace(/^\[|\]$/g, "");
    const addresses = isIP(hostname) ? [{ address: hostname, family: isIP(hostname) }]
      : await new Promise((accept, reject) => {
        const abort = () => reject(signal.reason);
        signal.addEventListener("abort", abort, { once: true });
        Promise.resolve().then(() => resolve(hostname, { all: true, verbatim: true }))
          .then(accept, reject).finally(() => signal.removeEventListener("abort", abort));
      });
    signal.throwIfAborted();
    if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) throw new Error("UNSAFE_URL");
    const outgoing = { ...headers };
    // Nunca encaminhe uma credencial da API para o CDN ou outro host.
    if (url.origin !== authorizationOrigin) {
      for (const name of Object.keys(outgoing)) {
        if (["authorization", "x-api-key", "cookie"].includes(name.toLowerCase())) delete outgoing[name];
      }
    }
    const response = await new Promise((resolveResponse, reject) => {
      const request = https.request(url, {
        method, headers: outgoing, signal, agent: false,
        lookup: (_host, opts, callback) => opts?.all
          ? callback(null, addresses) : callback(null, addresses[0].address, addresses[0].family),
      }, (incoming) => resolveResponse({ status: incoming.statusCode, headers: incoming.headers, body: incoming }));
      request.on("error", reject);
      request.end(body);
    });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    response.body.destroy();
    if (!response.headers.location || redirects === 4 || method !== "GET") throw new Error("INVALID_REDIRECT");
    url = parsePublicURL(new URL(response.headers.location, url));
  }
}

export async function readLimitedBody(response, maximum) {
  if (Number(response.headers["content-length"]) > maximum) {
    response.body.destroy();
    throw new Error("SIZE_LIMIT");
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maximum) { response.body.destroy(); throw new Error("SIZE_LIMIT"); }
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks, size);
}
