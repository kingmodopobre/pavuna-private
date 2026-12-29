import { PREFIX } from "../../config.js";
import { InvalidParameterError, WarningError } from "../../errors/index.js";
import { resendStickerWithMetadata } from "../../services/sticker.js";

export default {
  name: "tk",
  description: "Renomeia uma figurinha com o seu nome do WhatsApp.",
  commands: ["tk", "roubo"],
  usage: "tk (responda a uma figurinha, sem prefixo)",
  handle: async (props) => {
    const { isSticker, webMessage, args } = props;

    if (!isSticker || args.length > 0) {
      throw new InvalidParameterError(
        `Responda à figurinha e mande só tk. Também aceito ${PREFIX}tk, ${PREFIX}roubo e ,tk.`,
      );
    }

    const names = [webMessage?.pushName, webMessage?.notifyName];
    const displayName = names.find(
      (name) => typeof name === "string" && name.trim(),
    );

    if (!displayName) {
      throw new WarningError("O WhatsApp não informou seu nome de exibição.");
    }

    await resendStickerWithMetadata(props, {
      username: displayName.trim(),
      botName: "",
    });
  },
};
