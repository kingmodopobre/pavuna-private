import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import path from "node:path";
import { InvalidParameterError } from "../errors/index.js";
import { drummerDuck, DrummerDuckError, findTikTokURL } from "./drummerduck.js";

const execute = promisify(execFile);
async function extractAudio(input, output) {
  await execute("ffmpeg", ["-nostdin", "-v", "error", "-i", input, "-vn", "-c:a", "libmp3lame", "-q:a", "2", output],
    { timeout: 120_000, maxBuffer: 128 * 1024 });
}
export function createTikTokHandler({ client = drummerDuck, audio = false, convert = extractAudio } = {}) {
  return async ({ fullArgs = "", replyText = "", socket, remoteJid, webMessage,
    sendWaitReact, sendSuccessReact, sendErrorReply }) => {
    if (!fullArgs.trim() && !replyText.trim()) throw new InvalidParameterError("Você precisa enviar uma URL do TikTok!");
    let sent = false;
    try {
      const url = findTikTokURL(fullArgs, replyText);
      await sendWaitReact();
      await client.withVideo(url, async (file) => {
        if (!audio) {
          try { await socket.sendMessage(remoteJid, { video: { url: file }, mimetype: "video/mp4" }, { quoted: webMessage }); }
          catch { throw new Error("SEND_FAILED"); }
        } else {
          const output = path.join(path.dirname(file), `${randomUUID()}.mp3`);
          try {
            await convert(file, output);
            await socket.sendMessage(remoteJid, { audio: { url: output }, mimetype: "audio/mpeg", ptt: false }, { quoted: webMessage });
          } catch { throw new Error("AUDIO_FAILED"); }
          finally { await rm(output, { force: true }); }
        }
        sent = true;
      });
      await sendSuccessReact();
    } catch (error) {
      if (sent) return;
      await sendErrorReply(error instanceof DrummerDuckError ? error.message :
        error.message === "AUDIO_FAILED" ? "Não consegui preparar ou enviar o áudio desse vídeo. Tente novamente." :
        error.message === "SEND_FAILED" ? "O vídeo foi baixado, mas o WhatsApp não concluiu o envio. Tente novamente." :
        "Não consegui concluir esse download agora. Tente novamente em instantes.");
    }
  };
}
