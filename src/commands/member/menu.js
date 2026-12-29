import { getMenuBannerPath } from "../../branding.js";
import { PREFIX } from "../../config.js";
import { menuMessage } from "../../menu.js";

export default {
  name: "menu",
  description: "Mostra o painel principal da Pavuna Private",
  commands: ["menu", "help"],
  usage: PREFIX + "menu",
  /** @param {CommandHandleProps} props */
  handle: async ({ sendSuccessReact, sendImageFromFile }) => {
    await sendSuccessReact();
    await sendImageFromFile(getMenuBannerPath(), menuMessage());
  },
};
