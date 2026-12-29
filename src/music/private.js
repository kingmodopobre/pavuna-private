import { ONLY_GROUP_ID } from "../config.js";
import { getPrefix } from "../utils/database.js";
import { extractDataFromMessage, findCommandImport } from "../utils/index.js";
import { loadCommonFunctions } from "../utils/loadCommonFunctions.js";
import { normalizeUserJid } from "../utils/participantIdentity.js";
import { musicAliases } from "./command.js";
import { isBotOwner } from "../utils/ownerAccess.js";
import { getDeviceCode } from "./device.js";

export async function handleDeviceCode(socket, webMessage) {
  const jid = webMessage?.key?.remoteJid;
  if (webMessage?.key?.fromMe || !normalizeUserJid(jid)) return false;
  const message = webMessage.message;
  const text = message?.conversation ?? message?.extendedTextMessage?.text;
  if (typeof text !== "string" || text.trim() !== `${getPrefix(jid)}chavebot`) return false;
  if (!isBotOwner({ webMessage })) return true;
  let reply;
  try {
    const code = getDeviceCode().match(/.{1,24}/g).join("\n");
    reply = ["☠ *chave pública do aparelho*", "```", code, "```"].join("\n");
  } catch {
    reply = "☠ Não consegui preparar a chave do aparelho.";
  }
  await socket.sendMessage(jid, { text: reply }, { quoted: webMessage });
  return true;
}

export function createPrivateMusicHandler({ find = findCommandImport, common = loadCommonFunctions } = {}) {
  return async (socket, webMessage) => {
    if (webMessage?.key?.fromMe || !normalizeUserJid(webMessage?.key?.remoteJid) || process.env.PAVUNA_MUSIC_PRIVATE === "false" ||
      (ONLY_GROUP_ID && process.env.PAVUNA_MUSIC_PRIVATE !== "true")) return false;
    const data = extractDataFromMessage(webMessage);
    if (!musicAliases.includes(data.commandName) || data.prefix !== getPrefix(data.remoteJid)) return false;
    const { type, command } = await find(data.commandName);
    if (type !== "member" || command?.name !== "musica") return false;
    const context = common({ socket, webMessage }); if (!context) return false;
    await command.handle(context); return true;
  };
}
export const handlePrivateMusic = createPrivateMusicHandler();
