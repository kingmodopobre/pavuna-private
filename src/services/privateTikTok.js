import { ONLY_GROUP_ID } from "../config.js";
import { getPrefix } from "../utils/database.js";
import { extractDataFromMessage, findCommandImport } from "../utils/index.js";
import { normalizeUserJid } from "../utils/participantIdentity.js";
import { loadCommonFunctions } from "../utils/loadCommonFunctions.js";

const aliases = new Set(["tiktok", "ttk", "tik", "tiktokaudio", "tiktokmp3", "tikaudio", "tikmp3", "ttkaudio", "ttkmp3"]);
export function createPrivateTikTokHandler({ find = findCommandImport, common = loadCommonFunctions, now = Date.now } = {}) {
  const cooldowns = new Map(); const seen = new Map();
  return async (socket, webMessage) => {
    const key = webMessage?.key;
    if (key?.fromMe || !normalizeUserJid(key?.remoteJid) || process.env.PAVUNA_TIKTOK_PRIVATE === "false" ||
      (ONLY_GROUP_ID && process.env.PAVUNA_TIKTOK_PRIVATE !== "true")) return false;
    const data = extractDataFromMessage(webMessage);
    if (!aliases.has(data.commandName) || data.prefix !== getPrefix(data.remoteJid)) return false;
    const context = common({ socket, webMessage });
    if (!context) return false;
    const messageId = key.id ? `${key.remoteJid}:${key.id}` : null;
    const time = now();
    if (messageId && (seen.get(messageId) || 0) > time) return true;
    if (seen.size > 1000) for (const [id, expires] of seen) if (expires <= time) seen.delete(id);
    if (cooldowns.size > 1000) for (const [id, expires] of cooldowns) if (expires <= time) cooldowns.delete(id);
    if (seen.size >= 5000 || cooldowns.size >= 5000 || (cooldowns.get(key.remoteJid) || 0) > time) {
      await context.sendWarningReply("Espere alguns segundos antes de pedir outro download. 🎈"); return true;
    }
    const { type, command } = await find(data.commandName);
    if (type !== "member" || !["tik-tok", "tik-tok-audio"].includes(command?.name)) return false;
    if (messageId && (seen.get(messageId) || 0) > now()) return true;
    if ((cooldowns.get(key.remoteJid) || 0) > now()) {
      await context.sendWarningReply("Espere alguns segundos antes de pedir outro download. 🎈"); return true;
    }
    cooldowns.set(key.remoteJid, time + 3000); if (messageId) seen.set(messageId, time + 300_000);
    try { await command.handle(context); }
    catch { await context.sendErrorReply("Não consegui concluir esse download. Envie o comando com um link válido do TikTok ou responda à mensagem que contém o link. 🎈"); }
    return true;
  };
}
export const handlePrivateTikTok = createPrivateTikTokHandler();
