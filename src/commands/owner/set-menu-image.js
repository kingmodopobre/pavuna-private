import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { MENU_BANNER_PATH } from "../../branding.js";
import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import { errorLog } from "../../utils/logger.js";

export default {
  name: "set-menu-image",
  description: "Altera a imagem do menu do bot",
  commands: [
    "set-menu-image",
    "set-image",
    "set-imagem-menu",
    "set-img-menu",
    "set-menu-imagem",
    "set-menu-img",
  ],
  usage: `${PREFIX}set-menu-image (responda a uma imagem)`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({
    isImage,
    isReply,
    downloadImage,
    sendSuccessReply,
    sendErrorReply,
    webMessage,
  }) => {
    if (!isReply || !isImage) {
      throw new InvalidParameterError(
        "Você precisa responder a uma mensagem que contenha uma imagem!"
      );
    }

    try {
      const tempPath = await downloadImage(webMessage, "pavuna-menu-" + randomUUID());
      if (!tempPath) {
        await sendErrorReply("A imagem citada não está mais disponível.");
        return;
      }
      try {
        fs.mkdirSync(path.dirname(MENU_BANNER_PATH), { recursive: true });
        if (fs.existsSync(MENU_BANNER_PATH)) {
          fs.copyFileSync(MENU_BANNER_PATH, MENU_BANNER_PATH + ".bak");
        }
        fs.renameSync(tempPath, MENU_BANNER_PATH);
      } finally {
        fs.rmSync(tempPath, { force: true });
      }

      await sendSuccessReply("Imagem do menu atualizada.");
    } catch (error) {
      errorLog(`Erro ao alterar imagem do menu:  ${error}`);
      await sendErrorReply(
        "Ocorreu um erro ao tentar alterar a imagem do menu. Por favor, tente novamente."
      );
    }
  },
};
