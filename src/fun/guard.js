import { WarningError } from "../errors/index.js";
import { getPrefix } from "../utils/database.js";
import { funStore } from "./store.js";

const cooldowns = new Map();
const seen = new Map();
export function withFunGuard(handle) {
  return async (context) => {
    if (!context.remoteJid?.endsWith("@g.us")) throw new WarningError("As brincadeiras são usadas nos grupos.");
    if (!funStore.enabled(context.remoteJid)) throw new WarningError(
      `As brincadeiras estão desligadas aqui. Peça a um administrador para usar ${getPrefix(context.remoteJid)}brincadeiras on.`,
    );
    const key = `${context.remoteJid}:${context.userLid}`;
    const now = Date.now();
    const messageId = context.webMessage?.key?.id;
    const identity = messageId ? `${key}:${messageId}` : null;
    if (identity && (seen.get(identity) || 0) > now) return;
    if (seen.size > 5000) for (const [id, expires] of seen) if (expires <= now) seen.delete(id);
    if (seen.size > 10000) throw new WarningError("Muita gente brincando agora. Tente novamente em instantes.");
    if ((cooldowns.get(key) || 0) > now) throw new WarningError("Calma, estrela! Espere 2 segundos entre as brincadeiras. ✰");
    if (cooldowns.size > 5000) for (const [id, expires] of cooldowns) if (expires <= now) cooldowns.delete(id);
    if (cooldowns.size > 10000) throw new WarningError("Muita gente brincando agora. Tente novamente em instantes.");
    cooldowns.set(key, now + 2000);
    if (identity) seen.set(identity, now + 300_000);
    try { return await handle({ ...context, prefix: getPrefix(context.remoteJid) }); }
    catch (error) {
      if (error instanceof WarningError) throw error;
      throw new WarningError("Essa brincadeira não terminou agora. Tente novamente em instantes. ✰");
    }
  };
}
