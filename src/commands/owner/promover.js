import { PREFIX } from "../../config.js";
import { InvalidParameterError, WarningError } from "../../errors/index.js";
import { updateGroupParticipant } from "../../utils/groupModeration.js";
import { findCommandTarget } from "../../utils/participantIdentity.js";

export default {
  name: "promover",
  description: "Promove um membro a administrador do grupo.",
  commands: ["promover", "promove", "promote", "add-adm"],
  usage: `${PREFIX}promover @membro ou responda à mensagem`,
  handle: async (context) => {
    const { remoteJid, socket, getGroupMetadata, sendSuccessReply } = context;
    const metadata = await getGroupMetadata();
    const target = findCommandTarget(metadata, context);

    if (!target) {
      throw new InvalidParameterError("Marque um membro do grupo ou responda à mensagem dele.");
    }
    if (target.admin) {
      throw new WarningError("Este membro já é administrador.");
    }

    await updateGroupParticipant(socket, remoteJid, target, "promote");
    await sendSuccessReply("Membro promovido a administrador.");
  },
};
