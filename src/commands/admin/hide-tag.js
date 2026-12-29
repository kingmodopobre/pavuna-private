import { PREFIX } from "../../config.js";
import { WarningError } from "../../errors/index.js";
import { getParticipantJids } from "../../utils/participantIdentity.js";

export default {
  name: "hide-tag",
  description: "Marca os participantes sem mostrar a lista de nomes na mensagem",
  commands: ["hide-tag", "to-tag", "totag", "t", "marcar", "marca", "tag-all", "tagall"],
  usage: `t sozinho, respondendo a um texto, ou ${PREFIX}totag aviso`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ fullArgs, replyText, sendText, socket, remoteJid, sendReact }) => {
    if (!remoteJid?.endsWith("@g.us")) throw new WarningError("Use este comando dentro de um grupo.");
    const { participants } = await socket.groupMetadata(remoteJid);
    const mentions = [...new Set((participants || []).map((person) => getParticipantJids(person)[0]).filter(Boolean))];
    const text = fullArgs?.trim() || replyText?.trim() || "☠ *chamando geral* ☠\n⊹ ࣪ ˖ 🎈 ▸ atenção ao grupo";
    await sendReact("📢").catch(() => {});
    await sendText(text, mentions);
  },
};
