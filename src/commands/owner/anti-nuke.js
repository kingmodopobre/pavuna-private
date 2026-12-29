import { PREFIX } from "../../config.js";
import { InvalidParameterError } from "../../errors/index.js";
import {
  isActiveGroupRestriction,
  updateIsActiveGroupRestriction,
} from "../../utils/database.js";

export default {
  name: "anti-nuke",
  description: "Consulta ou configura a proteção contra alterações administrativas feitas pelo WhatsApp.",
  commands: ["anti-nuke", "antinuke", "antnuke"],
  usage: `${PREFIX}antinuke [1|0]`,
  handle: async ({ remoteJid, fullArgs, sendSuccessReply }) => {
    const setting = fullArgs.trim();
    if (setting && setting !== "0" && setting !== "1") {
      throw new InvalidParameterError("Use 1 para ativar ou 0 para desativar.");
    }

    if (setting) {
      updateIsActiveGroupRestriction(remoteJid, "anti-nuke", setting === "1");
    }

    const active = isActiveGroupRestriction(remoteJid, "anti-nuke");
    await sendSuccessReply(`Anti-nuke ${active ? "ativado" : "desativado"}.`);
  },
};
