import { delay } from "baileys";
import { BOT_NAME, PREFIX } from "../../../config.js";

export default {
  name: "enviar-contato",
  description: "Exemplo de como enviar um contato",
  commands: ["enviar-contato"],
  usage: `${PREFIX}enviar-contato`,
  /**
   * @param {CommandHandleProps} props
   */
  handle: async ({ socket, sendReply, sendReact, sendContact }) => {
    const account = socket.user?.id;
    const number = typeof account === "string"
      ? /^([1-9]\d{6,14})(?::\d+)?@s\.whatsapp\.net$/.exec(account)?.[1]
      : null;
    if (!number) {
      await sendReply("O número público do bot não está disponível.");
      return;
    }
    await sendReact("📲");

    await delay(3000);

    await sendReply("Vou enviar o cartão de contato da Pavuna Private.");

    await delay(3000);

    await sendContact("+" + number, BOT_NAME);

    await delay(3000);

    await sendReply(
      "Use a função `sendContact('+55 99 99999-9999', 'Nome do contato')` para enviar um contato!"
    );
  },
};
