import { randomUUID } from "node:crypto";
import { normalizeUserJid } from "../utils/participantIdentity.js";
import { getPrefix } from "../utils/database.js";
import { fromSmallCaps } from "../utils/styledText.js";
import { jamendo, validateMusicSearch } from "../services/jamendo.js";
import { safeRequest, readLimitedBody } from "../services/httpMedia.js";
import { musicLibrary } from "./library.js";
import { cleanText, durationText, rankTracks } from "./metadata.js";
import { MusicError, musicLog } from "./errors.js";

export const musicAliases = ["play", "musica", "buscar", "playinfo"];
function senderIdentities(context) {
  const key = context.webMessage?.key;
  return [...new Set((context.remoteJid?.endsWith("@g.us")
    ? [context.userLid, key?.participant, key?.participantAlt]
    : [context.userLid, key?.remoteJid, key?.remoteJidAlt]).map(normalizeUserJid).filter(Boolean))];
}
export function musicCaption(track) {
  const lines = ["☠ *música encontrada*", "", `🎵 *${track.name}*`, `👤 ${track.artist}`, `💿 ${track.album}`, `⏱ ${durationText(track.duration)}`];
  if (track.releasedate) lines.push(`📅 ${track.releasedate.split("-").reverse().join("/")}`);
  if (track.source === "jamendo") {
    lines.push("", `*Jamendo* · ${track.page}`);
    if (track.license) lines.push(`© ${track.license.name}`, track.license.url);
    if (track.downloadAllowed) lines.push("", `📥 *Download oficial:* ${track.download}`);
    else lines.push("", "📥 Download indisponível para esta faixa.");
  } else { lines.push("", `© ${track.license?.name || "Biblioteca local autorizada"}`); }
  return lines.filter((line) => line !== null).join("\n");
}
async function remoteCover(track, request) {
  if (!track.cover || new URL(track.cover).hostname !== "usercontent.jamendo.com") return null;
  let response;
  try {
    response = await request(track.cover, { timeoutMs: 10_000 });
    const mime = String(response.headers["content-type"] || "").split(";")[0];
    if (response.status !== 200 || !["image/jpeg", "image/png", "image/webp"].includes(mime)) { response.body.destroy(); return null; }
    const buffer = await readLimitedBody(response, 2 * 1024 * 1024);
    return buffer[0] === 255 && buffer[1] === 216 || buffer.toString("hex", 0, 8) === "89504e470d0a1a0a" || buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP" ? buffer : null;
  } catch { response?.body.destroy(); return null; }
}

export function createMusicController({ client = jamendo, library = musicLibrary, request = safeRequest, now = Date.now, log = musicLog, prefixFor = getPrefix } = {}) {
  const selections = new Map(); const recent = new Map(); const cooldowns = new Map(); const deliveries = new Map();
  function prune() {
    const time = now();
    for (const [id, session] of selections) if (session.expires <= time) selections.delete(id);
    for (const [id, value] of recent) if (value.expires <= time) recent.delete(id);
    for (const [id, expires] of cooldowns) if (expires <= time) cooldowns.delete(id);
    for (const [id, expires] of deliveries) if (expires <= time) deliveries.delete(id);
  }
  const owns = (session, context, identities) => session.chat === context.remoteJid && session.identities.some((id) => identities.includes(id));
  async function render(context, track, { infoOnly = false, session } = {}) {
    let file;
    if (track.source === "local") {
      if (infoOnly) track = await library.info(track.id);
      else { track = await library.resolve(track.id); file = track.file; }
      if (!track) throw new MusicError("LOCAL_UNAVAILABLE");
    }
    const text = musicCaption(track);
    const buttons = [];
    if (track.source === "jamendo" && track.downloadAllowed) buttons.push({ name: "cta_url", buttonParamsJson: JSON.stringify({ display_text: "📥 Download oficial", url: track.download }) });
    if (session) {
      for (const [index, item] of session.tracks.entries()) {
        if (index === 0) continue;
        buttons.push({ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: `${index + 1}. ${cleanText(item.name).slice(0, 35)}`, id: `${context.musicPrefix}play selecionar ${session.id} ${index + 1}` }) });
      }
    }
    const cover = track.source === "local" ? await library.cover(track.id) : await remoteCover(track, request);
    let captionSent = false;
    if (cover) {
      try {
        await context.socket.sendMessage(context.remoteJid, { image: cover, caption: text }, { quoted: context.webMessage, mediaUploadTimeoutMs: 30_000 });
        captionSent = true;
      } catch { /* A capa falhou; envie os dados uma única vez como texto. */ }
    }
    if (!captionSent || buttons.length) {
      const body = captionSent ? "☠ *opções*" : text;
      if (buttons.length) {
        try { await context.socket.sendMessage(context.remoteJid, { text: body, interactiveButtons: buttons, viewOnce: true }, { quoted: context.webMessage }); }
        catch {
          const alternatives = session?.tracks.slice(1).map((item, index) => `${index + 2} ▸ ${item.name} — ${item.artist}\n${context.musicPrefix}play selecionar ${session.id} ${index + 2}`).join("\n\n");
          await context.sendReply([captionSent ? track.downloadAllowed && track.source === "jamendo" ? `📥 ${track.download}` : "" : text, alternatives].filter(Boolean).join("\n\n"));
        }
      } else await context.sendReply(body);
    }
    if (file && !infoOnly) {
      try { await context.socket.sendMessage(context.remoteJid, { audio: { url: file }, mimetype: track.mime, ptt: false }, { quoted: context.webMessage, mediaUploadTimeoutMs: 60_000 }); }
      catch { throw new MusicError("SEND_FAILED", { stage: "local-audio-send" }); }
    }
    for (const identity of senderIdentities(context)) {
      if (recent.size >= 1000) recent.delete(recent.keys().next().value);
      recent.set(`${context.remoteJid}:${identity}`, { track, expires: now() + 300_000 });
    }
  }
  return {
    prune,
    async handle(context) {
      prune();
      const identities = senderIdentities(context);
      if (!identities.length) throw new MusicError("INVALID_SELECTION");
      const actor = identities.find((id) => id.endsWith("@lid")) || identities[0];
      const scope = `${context.remoteJid}:${actor}`;
      const messageId = context.webMessage?.key?.id ? `${context.remoteJid}:${context.webMessage.key.id}` : null;
      if (messageId && (deliveries.get(messageId) || 0) > now()) return;
      const prefix = prefixFor(context.remoteJid);
      context = { ...context, musicPrefix: prefix };
      let argument = context.fullArgs?.trim() || "";
      let sent = false;
      try {
        if ((cooldowns.get(scope) || 0) > now()) throw new MusicError("COOLDOWN");
        if (deliveries.size >= 5000 || cooldowns.size >= 5000) throw new MusicError("BUSY");
        cooldowns.set(scope, now() + 3000); if (messageId) deliveries.set(messageId, now() + 300_000);
        if (context.commandName === "buscar") {
          const [subcommand] = argument.split(/\s+/);
          if (!/^m[uú]sica$/i.test(fromSmallCaps(subcommand))) throw new MusicError("EMPTY_SEARCH");
          argument = argument.slice(subcommand.length).trim();
        }
        const selection = /^selecionar\s+([a-f0-9]{8})\s+([1-5])$/i.exec(argument);
        if (selection) {
          const session = selections.get(selection[1]);
          if (!session || session.expires <= now()) throw new MusicError("EXPIRED_SELECTION");
          if (!owns(session, context, identities)) throw new MusicError("INVALID_SELECTION");
          const index = Number(selection[2]) - 1;
          if (!session.tracks[index]) throw new MusicError("INVALID_SELECTION");
          if (session.selected.has(index)) return;
          session.selected.add(index);
          await context.sendWaitReact();
          await render(context, session.tracks[index], { infoOnly: session.infoOnly });
        } else if (context.commandName === "playinfo" && !argument) {
          const value = identities.map((id) => recent.get(`${context.remoteJid}:${id}`)).find((value) => value?.expires > now());
          if (!value) throw new MusicError("NOT_FOUND");
          await context.sendWaitReact(); await render(context, value.track, { infoOnly: true });
        } else {
          const localOnly = /^local(?:\s|$)/i.test(argument);
          if (localOnly) argument = argument.replace(/^local\s*/i, "");
          const query = validateMusicSearch(argument);
          await context.sendWaitReact();
          let tracks = [];
          if (context.commandName === "playinfo" && /^\d{1,15}$/.test(query) && !localOnly) {
            const track = await client.info(query); if (track) tracks = [track];
          } else {
            let local = [];
            try { local = await library.search(query); } catch (error) { log(error.code || "LOCAL_UNAVAILABLE", { stage: "local-search" }); }
            let remote = [];
            if (!localOnly) {
              try { remote = await client.search(query); }
              catch (error) { if (!local.length) throw error; log(error.code || "UNAVAILABLE", { stage: "catalog-search" }); }
            }
            tracks = rankTracks([...local, ...remote], query);
          }
          tracks = [...new Map(tracks.map((track) => [track.id, track])).values()].slice(0, 5);
          if (!tracks.length) throw new MusicError("NOT_FOUND");
          for (const [id, previous] of selections) if (owns(previous, context, identities)) selections.delete(id);
          if (tracks.length > 1 && selections.size >= 500) throw new MusicError("BUSY");
          const session = { id: randomUUID().slice(0, 8), chat: context.remoteJid, identities, tracks, selected: new Set([0]), infoOnly: context.commandName === "playinfo", expires: now() + 60_000 };
          if (tracks.length > 1) selections.set(session.id, session);
          await render(context, tracks[0], { infoOnly: context.commandName === "playinfo", session: tracks.length > 1 ? session : null });
        }
        sent = true; await context.sendSuccessReact();
      } catch (error) {
        if (sent) return;
        const failure = error instanceof MusicError ? error : new MusicError("SEND_FAILED");
        log(failure.code, failure.details);
        const example = failure.code === "EMPTY_SEARCH" ? `\n${prefix}${context.commandName === "buscar" ? "buscar musica" : context.commandName} instrumental` : "";
        await context.sendErrorReply(`${failure.message}${example}`);
      }
    },
  };
}
export const musicController = createMusicController();
const cleanup = setInterval(() => musicController.prune(), 30_000); cleanup.unref();
