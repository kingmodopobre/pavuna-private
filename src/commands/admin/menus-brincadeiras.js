import { PREFIX, BOT_NAME, BOT_EMOJI } from "../../config.js";
import { getMenuBannerPath } from "../../branding.js";
import { getPrefix } from "../../utils/database.js";
import { funMenu, funMenuCategories } from "../../fun/menus.js";

export default {
  name: "menus-brincadeiras", description: "Categorias completas das brincadeiras para administradores",
  commands: Object.keys(funMenuCategories), usage: `${PREFIX}menujogos`,
  handle: async ({ commandName, remoteJid, sendImageFromFile, sendText, sendSuccessReact }) => {
    const text = funMenu(commandName, getPrefix(remoteJid));
    await sendSuccessReact();
    if (text.length <= 1000) await sendImageFromFile(getMenuBannerPath(), text);
    else { await sendImageFromFile(getMenuBannerPath(), `☠ *${BOT_NAME.toLowerCase()}* ${BOT_EMOJI}\nO menu completo está logo abaixo.`); await sendText(text); }
  },
};
