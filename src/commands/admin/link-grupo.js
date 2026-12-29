/**
 * Comando para obter o link do grupo
 *
 * @author Valéria
 */
import { BOT_NAME, PREFIX } from "../../config.js";
import { formatPavunaMessage } from "../../branding.js";
import { errorLog } from "../../utils/logger.js";

export default {
  name: "link-grupo",
  description: "Envia o convite do grupo com botão para copiar",
  commands: ["link-grupo", "link-gp"],
  usage: `l ou ${PREFIX}link-grupo`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    socket,
    sendReact,
    sendReply,
    sendErrorReply,
    remoteJid,
  }) => {
    if (!remoteJid?.endsWith("@g.us")) {
      await sendErrorReply("Use este comando dentro de um grupo.");
      return;
    }
    let groupCode;
    try {
      groupCode = await socket.groupInviteCode(remoteJid);
      if (typeof groupCode !== "string" || !groupCode.trim()) throw new Error("Convite indisponível");
    } catch (error) {
      errorLog(`Erro ao consultar convite do grupo: ${error.message}`);
      await sendErrorReply("Não consegui buscar o convite. Confira se estou como administrador e conectado ao WhatsApp.");
      return;
    }
    const groupInviteLink = `https://chat.whatsapp.com/${groupCode}`;
    const text = formatPavunaMessage([
      "✦ *CONVITE DO GRUPO* ✦",
      "Toque em *Copiar link* para compartilhar.",
      "",
      groupInviteLink,
    ].join("\n"));
    await sendReact("🔗").catch(() => {});
    try {
      await socket.sendMessage(remoteJid, {
        text,
        footer: `⋆｡˚ ✦ 🎈 ${BOT_NAME} ✦ ˚｡⋆`,
        interactiveButtons: [{
          name: "cta_copy",
          buttonParamsJson: JSON.stringify({ display_text: "✦ Copiar link", copy_code: groupInviteLink }),
        }],
        viewOnce: true,
      });
    } catch (error) {
      errorLog(`Botão de copiar indisponível; enviando o convite em texto. ${error.message}`);
      await sendReply(text);
    }
  },
};
