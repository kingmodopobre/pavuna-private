import { getMenuBannerPath } from "../../branding.js";
import { PREFIX } from "../../config.js";
import { menuMessage } from "../../menu.js";

export default {
  name: "menu",
  description: "Abre os menus da Pavuna Private para administradores",
  commands: ["menu", "help", "menuadm", "menuadmin", "menudono", "menuowner", "menufig", "menufigurinhas"],
  usage: PREFIX + "menu",
  /** @param {CommandHandleProps} props */
  handle: async ({ commandName, sendSuccessReact, sendImageFromFile }) => {
    const section = {
      menuadm: "admin", menuadmin: "admin",
      menudono: "dono", menuowner: "dono",
      menufig: "figurinhas", menufigurinhas: "figurinhas",
    }[commandName] || "principal";
    await sendSuccessReact();
    await sendImageFromFile(getMenuBannerPath(), menuMessage(section));
  },
};
