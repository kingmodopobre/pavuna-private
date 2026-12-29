import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { statSync } from "node:fs";
import { stat, rename, rm } from "node:fs/promises";
import path from "node:path";
import { TikTokError } from "./tiktokErrors.js";

const execute = promisify(execFile);
export async function transcodeForWhatsApp(file, { signal, maxBytes, copyVideo = false, run = execute } = {}) {
  const output = path.join(path.dirname(file), `${randomUUID()}.mp4`);
  const sizeController = new AbortController();
  let tooLarge = false;
  const monitor = setInterval(() => {
    try { if (statSync(output).size > maxBytes) { tooLarge = true; sizeController.abort(); } }
    catch { /* A saída ainda não foi criada pelo FFmpeg. */ }
  }, 100);
  monitor.unref();
  try {
    await run("ffmpeg", ["-nostdin", "-v", "error", "-threads", "1", "-filter_threads", "1", "-protocol_whitelist", "file,pipe", "-i", file,
      "-map", "0:v:0", "-map", "0:a:0?", ...(copyVideo ? ["-c:v", "copy"] :
        ["-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p"]),
      "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", output], {
      timeout: 60_000, maxBuffer: 128 * 1024,
      signal: signal ? AbortSignal.any([signal, sizeController.signal]) : sizeController.signal,
    });
    if ((await stat(output)).size > maxBytes) throw new TikTokError("SIZE_LIMIT");
    await rename(output, file);
  } catch (error) {
    if (tooLarge) throw new TikTokError("SIZE_LIMIT");
    if (signal?.aborted) throw new TikTokError("TIMEOUT");
    if (error instanceof TikTokError) throw error;
    throw new TikTokError("CORRUPT");
  } finally { clearInterval(monitor); await rm(output, { force: true }); }
}
