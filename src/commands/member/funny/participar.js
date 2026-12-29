import { PREFIX } from "../../../config.js";
import { WarningError } from "../../../errors/index.js";
import { getPrefix } from "../../../utils/database.js";
import { participants, author } from "../../../fun/identity.js";
import { funStore } from "../../../fun/store.js";

export default {
  name: "participar", commands: ["participar", "brincar"],
  description: "Controla sua participação em pares aleatórios e votações sociais",
  usage: `${PREFIX}participar on/off`,
  handle: async (context) => {
    if (!context.remoteJid.endsWith("@g.us")) throw new WarningError("Use essa opção no grupo.");
    const list = await participants(context); const from = author(context, list);
    const option = context.fullArgs?.trim().toLowerCase();
    if (!["on", "off", "1", "0"].includes(option)) return context.sendReply(`✰ Use ${getPrefix(context.remoteJid)}participar on ou off.\nEssa escolha vale para pares sorteados e votações sociais. Rankings de resenha sorteiam entre todos os integrantes.`);
    const enabled = ["on", "1"].includes(option);
    funStore.change(context.remoteJid, (state) => {
      state.volunteers = state.volunteers.filter((jid) => jid !== from.jid);
      if (enabled) state.volunteers.push(from.jid);
    });
    return context.sendReply(`✰ Você ${enabled ? "entrou nos" : "saiu dos"} sorteios de pares e votações sociais deste grupo. 🎈\nOs rankings continuam incluindo todos.`);
  },
};
