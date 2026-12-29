import { PREFIX } from "../../config.js";
import { WarningError } from "../../errors/index.js";
import { getPrefix } from "../../utils/database.js";
import { funStore } from "../../fun/store.js";
import { sessions } from "../../fun/sessions.js";

export default {
  name: "brincadeiras",
  description: "Ativa ou desativa as brincadeiras neste grupo",
  commands: ["brincadeiras", "modobrincadeiras"], usage: `${PREFIX}brincadeiras on/off/status`,
  handle: async ({ remoteJid, fullArgs = "", sendReply, sendSuccessReact }) => {
    const prefix = getPrefix(remoteJid); const option = fullArgs.trim().toLowerCase();
    if (!option || option === "status") {
      const state = funStore.group(remoteJid);
      return sendReply(`🎈 *brincadeiras: ${state.enabled ? "on ✅" : "off ⛔"}*\n☠ ${prefix}brincadeiras on\n☠ ${prefix}brincadeiras off\n☠ ${prefix}menubrincadeiras\nFotos em ship: ${state.photos ? "ligadas" : "desligadas"}.\n☠ ${prefix}brincadeiras fotos on/off`);
    }
    if (/^fotos (on|off)$/.test(option)) {
      funStore.change(remoteJid, (state) => { state.photos = option.endsWith("on"); });
      return sendReply(`☠ *fotos dos pares: ${option.endsWith("on") ? "on ✅" : "off ⛔"}*`);
    }
    if (!["on", "off", "1", "0"].includes(option)) throw new WarningError(`Use ${prefix}brincadeiras on, off ou status.`);
    const enabled = ["on", "1"].includes(option);
    funStore.change(remoteJid, (state) => { state.enabled = enabled; if (!enabled) state.proposals = {}; });
    if (!enabled) sessions.clearGroup(remoteJid);
    await sendSuccessReact();
    await sendReply(enabled ? `☠ *brincadeiras ligadas!* 🎈\n${prefix}menubrincadeiras` : "☠ *brincadeiras desligadas.* 🎈");
  },
};
