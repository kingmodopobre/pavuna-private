import webp from "node-webpmux";
import { readLimitedBody, parsePublicURL, safeRequest } from "./httpMedia.js";

const endpoint = "https://zone.api.br/api/brat";
export class BratError extends Error {}
const unavailable = "A criação de figurinhas está indisponível agora. Tente novamente em instantes.";

export function createZoneBratClient({ request = safeRequest } = {}) {
  return {
    async create(text, animated = false) {
      const signal = AbortSignal.timeout(15_000);
      try {
        const params = new URLSearchParams({ text, animado: String(animated) });
        const response = await request(`${endpoint}?${params}`, { signal });
        if (response.status === 429) {
          response.body.destroy();
          throw new BratError("O limite de figurinhas foi atingido. Aguarde um pouco e tente novamente.");
        }
        if (response.status !== 200) { response.body.destroy(); throw new BratError(unavailable); }
        let result;
        try { result = JSON.parse((await readLimitedBody(response, 64 * 1024)).toString("utf8")); }
        catch (error) {
          if (signal.aborted) throw error;
          throw new BratError("O serviço de figurinhas retornou uma resposta inválida. Tente novamente.");
        }
        if (result?.status !== true) throw new BratError(unavailable);
        let url;
        try { url = parsePublicURL(result.imagem); }
        catch { throw new BratError("O serviço retornou um endereço de figurinha inválido. Tente novamente."); }
        const media = await request(url.href, { signal });
        if (media.status === 429) {
          media.body.destroy();
          throw new BratError("O limite de figurinhas foi atingido. Aguarde um pouco e tente novamente.");
        }
        if (media.status !== 200) { media.body.destroy(); throw new BratError(unavailable); }
        const mime = String(media.headers["content-type"] || "").split(";")[0].toLowerCase();
        if (!["image/webp", "application/octet-stream"].includes(mime)) {
          media.body.destroy(); throw new BratError("O serviço não retornou uma figurinha WebP válida.");
        }
        const buffer = await readLimitedBody(media, 512 * 1024);
        if (buffer.length < 20 || buffer.toString("ascii", 0, 4) !== "RIFF" ||
            buffer.toString("ascii", 8, 12) !== "WEBP" || buffer.readUInt32LE(4) + 8 !== buffer.length) {
          throw new BratError("O serviço retornou uma figurinha danificada. Tente novamente.");
        }
        const image = new webp.Image();
        try { await image.load(buffer); }
        catch { throw new BratError("O serviço retornou uma figurinha danificada. Tente novamente."); }
        if (image.width !== 512 || image.height !== 512 || (animated && !image.hasAnim) || (!animated && image.hasAnim)) {
          throw new BratError("O serviço retornou uma figurinha em formato diferente do solicitado. Tente novamente.");
        }
        return { buffer, animated: image.hasAnim };
      } catch (error) {
        if (signal.aborted || ["TimeoutError", "AbortError"].includes(error.name)) {
          throw new BratError("A criação da figurinha demorou mais de 15 segundos. Tente novamente.");
        }
        if (error instanceof BratError) throw error;
        if (error.message === "SIZE_LIMIT") throw new BratError("A figurinha ultrapassa o tamanho permitido. Tente uma frase menor.");
        throw new BratError(unavailable);
      }
    },
  };
}
export const zoneBrat = createZoneBratClient();
