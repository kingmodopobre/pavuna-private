import { ONLY_GROUP_ID } from "../config.js";
import { getPrefix } from "../utils/database.js";
import { extractDataFromMessage, findCommandImport } from "../utils/index.js";
import { loadCommonFunctions } from "../utils/loadCommonFunctions.js";
import { normalizeUserJid } from "../utils/participantIdentity.js";
import { musicAliases } from "./command.js";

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
