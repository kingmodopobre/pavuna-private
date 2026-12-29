import { PREFIX } from "../../config.js";
import { DangerError, InvalidParameterError } from "../../errors/index.js";
import { resendStickerWithMetadata } from "../../services/sticker.js";

export default {
  name: "rename",
  description: "Define o pacote e o autor de uma figurinha.",
  commands: ["rename", "renomear", "rn"],
  usage: `${PREFIX}rename pacote / autor (responda a uma figurinha)`,
  handle: async (props) => {
    const { isSticker, args } = props;
    if (!isSticker) {
      throw new InvalidParameterError(
        "Você precisa responder a uma figurinha!"
      );
    }

    if (args.length !== 2) {
      throw new InvalidParameterError(
        "Você precisa fornecer o pacote e o autor no formato: pacote / autor"
      );
    }

    const pack = args[0];
    const author = args[1];

    if (!pack || !author) {
      throw new InvalidParameterError(
        "Você precisa fornecer o pacote e o autor no formato: pacote / autor"
      );
    }

    const minLength = 2;
    const maxLength = 50;

    if (pack.length < minLength || pack.length > maxLength) {
      throw new DangerError(
        `O pacote deve ter entre ${minLength} e ${maxLength} caracteres.`
      );
    }

    if (author.length < minLength || author.length > maxLength) {
      throw new DangerError(
        `O autor deve ter entre ${minLength} e ${maxLength} caracteres.`
      );
    }

    await resendStickerWithMetadata(props, { username: pack, botName: author });
  },
};
