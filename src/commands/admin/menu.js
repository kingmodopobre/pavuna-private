import { getMenuBannerPath } from "../../branding.js";
import { PREFIX } from "../../config.js";
import { menuIntro, menuMessage } from "../../menu.js";
import { isActiveGroup } from "../../utils/database.js";

export default {
  name: "menu",
  description: "Abre os menus da Pavuna Private para administradores",
  commands: [
    "menu", "help", "menuadm", "menuadmin", "menudono", "menuowner", "menufig", "menufigurinhas",
    "menudl", "menudownloads", "menubn", "menubrincadeiras", "menuia", "menuutil", "menuutils", "noprefix",
  ],
  usage: PREFIX + "menu",
  /** @param {CommandHandleProps} props */
  handle: async ({ commandName, remoteJid, sendSuccessReact, sendImageFromFile, sendText }) => {
    const section = {
      menuadm: "admin", menuadmin: "admin",
      menudono: "dono", menuowner: "dono",
      menufig: "figurinhas", menufigurinhas: "figurinhas",
      menudl: "downloads", menudownloads: "downloads",
      menubn: "brincadeiras", menubrincadeiras: "brincadeiras",
      menuia: "ia", menuutil: "utilidades", menuutils: "utilidades", noprefix: "atalhos",
    }[commandName] || "principal";
    const context = { groupActive: remoteJid ? isActiveGroup(remoteJid) : true };
    const message = menuMessage(section, context);
    await sendSuccessReact();
    if (message.length <= 1000) {
      await sendImageFromFile(getMenuBannerPath(), message);
    } else {
      await sendImageFromFile(getMenuBannerPath(), menuIntro(context));
      await sendText(message);
    }
  },
};
