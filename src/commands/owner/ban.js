import { PREFIX } from "../../config.js";
import { DangerError, InvalidParameterError } from "../../errors/index.js";
import { isProtectedParticipant, updateGroupParticipant } from "../../utils/groupModeration.js";
import { findCommandTarget } from "../../utils/participantIdentity.js";

export default {
  name: "ban",
  description: "Remove um membro do grupo.",
  commands: ["ban", "kick", "banir"],
  usage: `${PREFIX}ban @membro ou responda à mensagem`,
  handle: async (context) => {
    const { remoteJid, socket, getGroupMetadata, sendSuccessReply } = context;
    const metadata = await getGroupMetadata();
    const target = findCommandTarget(metadata, context);

    if (!target) {
      throw new InvalidParameterError("Marque um membro do grupo ou responda à mensagem dele.");
    }
    if (isProtectedParticipant(socket, metadata, target)) {
      throw new DangerError("Este membro está protegido.");
    }

    await updateGroupParticipant(socket, remoteJid, target, "remove");
    await sendSuccessReply("Membro removido do grupo.");
  },
};
