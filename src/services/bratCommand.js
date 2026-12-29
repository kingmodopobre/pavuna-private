import { BOT_EMOJI, BOT_NAME, PREFIX } from "../config.js";
import { InvalidParameterError } from "../errors/index.js";
import { getRequesterStickerMetadata, addStickerMetadataToBuffer } from "./sticker.js";
import { BratError, zoneBrat } from "./zoneBrat.js";

export function createBratHandler({ animated = false, client = zoneBrat } = {}) {
  return async ({ fullArgs = "", replyText = "", prefix = PREFIX, webMessage,
    sendWaitReact, sendStickerFromBuffer, sendSuccessReact, sendErrorReply }) => {
    const text = fullArgs.trim() ? fullArgs : replyText;
    if (!text.trim()) throw new InvalidParameterError(
      `Digite uma frase para transformar em figurinha.\n\nExemplo:\n${prefix}${animated ? "bratvid" : "brat"} hoje não`,
    );
    if (text.length > 2000) throw new InvalidParameterError("Use uma frase com até 2.000 caracteres.");
    const metadata = { ...getRequesterStickerMetadata(webMessage), botName: `${BOT_EMOJI} ${BOT_NAME}` };
    let sent = false;
    try {
      await sendWaitReact();
      const sticker = await client.create(text, animated);
      const buffer = await addStickerMetadataToBuffer(sticker.buffer, metadata);
      const maximum = animated ? 500 * 1024 : 100 * 1024;
      if (buffer.length > maximum) throw new BratError("A figurinha ultrapassa o tamanho permitido pelo WhatsApp. Tente uma frase menor.");
      try { await sendStickerFromBuffer(buffer, true, sticker.animated); }
      catch { throw new BratError("A figurinha ficou pronta, mas o WhatsApp não concluiu o envio. Tente novamente."); }
      sent = true;
      await sendSuccessReact();
    } catch (error) {
      if (!sent) await sendErrorReply(error instanceof BratError ? error.message : "Não consegui criar essa figurinha agora. Tente novamente.");
    }
  };
}
