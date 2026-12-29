import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { ASSETS_DIR } from "../config.js";
import { MusicError } from "./errors.js";
import { cleanText, rankTracks, trackScore } from "./metadata.js";

export const MUSIC_LIBRARY_DIR = path.join(ASSETS_DIR, "local", "music");
export const AUDIO_MIMES = { ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".aac": "audio/aac", ".ogg": "audio/ogg", ".opus": "audio/ogg; codecs=opus", ".wav": "audio/wav" };
const execute = promisify(execFile);
export async function inspectLocalAudio(file, run = execute) {
  try {
    const { stdout, stderr } = await run("ffprobe", ["-v", "error", "-protocol_whitelist", "file,pipe", "-show_entries", "stream=codec_type,codec_name:stream_disposition=attached_pic:format=duration", "-of", "json", file], { timeout: 15_000, maxBuffer: 64 * 1024 });
    const result = JSON.parse(stdout);
    const audio = result.streams?.filter((stream) => stream.codec_type === "audio") || [];
    if (stderr?.trim() || !audio.length || result.streams.some((stream) => stream.codec_type === "video" && stream.disposition?.attached_pic !== 1) ||
      !(Number(result.format?.duration) > 0) || audio.some((stream) => !/^(mp3|aac|opus|vorbis|pcm_s16le|pcm_s24le|pcm_f32le)$/.test(stream.codec_name))) throw new Error("Invalid audio");
    return { duration: Math.floor(Number(result.format.duration)) };
  } catch { throw new MusicError("LOCAL_INVALID"); }
}
export async function validateAudioFile(file, maximum = 16 * 1024 * 1024) {
  const extension = path.extname(file).toLowerCase(); const mime = AUDIO_MIMES[extension];
  if (!mime) throw new MusicError("LOCAL_INVALID");
  const details = await fs.stat(file);
  if (!details.isFile() || details.size === 0) throw new MusicError("LOCAL_INVALID");
  if (details.size > maximum) throw new MusicError("LOCAL_TOO_LARGE");
  const handle = await fs.open(file, "r");
  try {
    const header = Buffer.alloc(16); await handle.read(header, 0, 16, 0);
    const valid = [".mp3", ".aac"].includes(extension) ? header.toString("ascii", 0, 3) === "ID3" || (header[0] === 255 && (header[1] & 224) === 224)
      : extension === ".wav" ? header.toString("ascii", 0, 4) === "RIFF" && header.toString("ascii", 8, 12) === "WAVE"
      : extension === ".m4a" ? header.toString("ascii", 4, 8) === "ftyp" : header.toString("ascii", 0, 4) === "OggS";
    if (!valid) throw new MusicError("LOCAL_INVALID");
  } finally { await handle.close(); }
  return { mime, bytes: details.size };
}
export function createMusicLibrary({ root = MUSIC_LIBRARY_DIR, probe = inspectLocalAudio } = {}) {
  const catalog = path.join(root, "catalog.json");
  async function entries() {
    try {
      const metadata = await fs.stat(catalog);
      if (metadata.size > 512 * 1024) throw new MusicError("LOCAL_UNAVAILABLE");
      const data = JSON.parse(await fs.readFile(catalog, "utf8"));
      if (!Array.isArray(data.tracks) || data.tracks.length > 500) throw new MusicError("LOCAL_UNAVAILABLE");
      return data.tracks.filter((track) => track?.authorized === true && /^[a-zA-Z0-9_-]{1,80}$/.test(track.id) && cleanText(track.name) && cleanText(track.artist) && typeof track.file === "string");
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw new MusicError("LOCAL_UNAVAILABLE");
    }
  }
  function metadata(entry) {
    return { source: "local", id: `local:${entry.id}`, name: cleanText(entry.name), artist: cleanText(entry.artist), album: cleanText(entry.album, "Biblioteca local"),
      duration: Number.isFinite(Number(entry.duration)) ? Number(entry.duration) : null, releasedate: /^\d{4}-\d{2}-\d{2}$/.test(entry.releasedate || "") ? entry.releasedate : null,
      license: { name: cleanText(entry.license, "Uso autorizado pelo proprietário"), url: null }, page: null, download: null, downloadAllowed: true, cover: null };
  }
  async function contained(relative) {
    if (typeof relative !== "string" || path.isAbsolute(relative) || !relative || relative.includes("\0")) throw new MusicError("LOCAL_UNAVAILABLE");
    const resolvedRoot = await fs.realpath(root); const file = await fs.realpath(path.resolve(root, relative));
    const relation = path.relative(resolvedRoot, file);
    if (!relation || relation.startsWith("..") || path.isAbsolute(relation)) throw new MusicError("LOCAL_UNAVAILABLE");
    return file;
  }
  return {
    async search(query) {
      return rankTracks((await entries()).map(metadata).filter((track) => trackScore(track, query) > 0), query).slice(0, 10);
    },
    async info(id) { const entry = (await entries()).find((track) => `local:${track.id}` === id); return entry ? metadata(entry) : null; },
    async resolve(id) {
      const entry = (await entries()).find((track) => `local:${track.id}` === id);
      if (!entry) throw new MusicError("LOCAL_UNAVAILABLE");
      try {
        const file = await contained(entry.file); const details = await validateAudioFile(file); const inspected = await probe(file);
        return { ...metadata(entry), ...details, file, duration: inspected.duration };
      } catch (error) { if (error instanceof MusicError) throw error; throw new MusicError("LOCAL_UNAVAILABLE"); }
    },
    async cover(id) {
      const entry = (await entries()).find((track) => `local:${track.id}` === id);
      if (!entry?.cover) return null;
      try {
        const file = await contained(entry.cover); const details = await fs.stat(file);
        if (!details.isFile() || details.size > 2 * 1024 * 1024) return null;
        const buffer = await fs.readFile(file);
        return buffer[0] === 255 && buffer[1] === 216 || buffer.toString("hex", 0, 8) === "89504e470d0a1a0a" || buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP" ? buffer : null;
      } catch { return null; }
    },
  };
}
export const musicLibrary = createMusicLibrary();
