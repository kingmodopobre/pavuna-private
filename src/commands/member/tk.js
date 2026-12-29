import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { getRequesterStickerMetadata, resendStickerWithMetadata } from "../../services/sticker.js";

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

    await resendStickerWithMetadata(props, getRequesterStickerMetadata(webMessage));
  },
};
