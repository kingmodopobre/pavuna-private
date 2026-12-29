import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import path from "node:path";
import { InvalidParameterError } from "../errors/index.js";
import { tiktokDownloader, DrummerDuckError, findTikTokURL } from "./drummerduck.js";
import { tiktokLog } from "./tiktokErrors.js";

const execute = promisify(execFile);
async function extractAudio(input, output) {
  await execute("ffmpeg", ["-nostdin", "-v", "error", "-i", input, "-vn", "-c:a", "libmp3lame", "-q:a", "2", output],
    { timeout: 120_000, maxBuffer: 128 * 1024 });
}
export function createTikTokHandler({ client = tiktokDownloader, audio = false, convert = extractAudio, log = tiktokLog } = {}) {
  const deliveries = new Map();
  return async ({ fullArgs = "", replyText = "", socket, remoteJid, webMessage,
    sendWaitReact, sendSuccessReact, sendErrorReply }) => {
    const identity = webMessage?.key?.id ? `${remoteJid}:${webMessage.key.id}` : null;
    const now = Date.now();
    if (identity && (deliveries.get(identity) || 0) > now) return;
    if (deliveries.size > 1000) for (const [id, expires] of deliveries) if (expires <= now) deliveries.delete(id);
    if (deliveries.size >= 5000) { await sendErrorReply("Há muitos pedidos em andamento. Tente novamente em instantes. 🎈"); return; }
    if (identity) deliveries.set(identity, now + 300_000);
    if (!fullArgs.trim() && !replyText.trim()) throw new InvalidParameterError("Você precisa enviar uma URL do TikTok!");
    let sent = false;
    try {
      const url = findTikTokURL(fullArgs, replyText);
      await sendWaitReact();
      await client.withVideo(url, async (file) => {
        if (!audio) {
          try { await socket.sendMessage(remoteJid, { video: { url: file }, mimetype: "video/mp4" }, { quoted: webMessage, mediaUploadTimeoutMs: 60_000 }); }
          catch { throw new Error("SEND_FAILED"); }
        } else {
          const output = path.join(path.dirname(file), `${randomUUID()}.mp3`);
          try {
            await convert(file, output);
            await socket.sendMessage(remoteJid, { audio: { url: output }, mimetype: "audio/mpeg", ptt: false }, { quoted: webMessage, mediaUploadTimeoutMs: 60_000 });
          } catch { throw new Error("AUDIO_FAILED"); }
          finally { await rm(output, { force: true }); }
        }
        sent = true;
        log("Midia enviada com sucesso", { stage: "send" });
      });
      await sendSuccessReact();
    } catch (error) {
      if (sent) return;
      log("Falha na operacao", { stage: error.message === "SEND_FAILED" || error.message === "AUDIO_FAILED" ? "send" : error.stage || "download", code: error.code || "SEND_OR_PREPARATION_FAILED", provider: error.provider, httpStatus: error.httpStatus, technical: error.technical });
      await sendErrorReply(error instanceof DrummerDuckError ? error.message :
        error.message === "AUDIO_FAILED" ? "Não consegui preparar ou enviar o áudio desse vídeo. Tente novamente." :
        error.message === "SEND_FAILED" ? "O vídeo foi baixado, mas o WhatsApp não concluiu o envio. Tente novamente." :
        "Não consegui concluir esse download agora. Tente novamente em instantes.");
    }
  };
}
