import { PREFIX } from "../../config.js";

export default {
  name: "set-prefix",
  description: "Mostra o prefixo fixo do bot.",
  commands: [
    "set-prefix",
    "altera-prefix",
    "altera-prefixo",
    "alterar-prefix",
    "alterar-prefixo",
    "muda-prefix",
    "muda-prefixo",
    "mudar-prefix",
    "mudar-prefixo",
    "set-prefixo",
  ],
  usage: `${PREFIX}set-prefix`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: ({ sendReply }) => sendReply(`O prefixo do bot é ${PREFIX}.`),
};
