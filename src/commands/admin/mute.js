import { PREFIX } from "../../config.js";
import { DangerError, InvalidParameterError, WarningError } from "../../errors/index.js";
import { checkIfMemberIsMuted, muteMember } from "../../utils/database.js";
import { isProtectedParticipant } from "../../utils/groupModeration.js";
import { findCommandTarget, getParticipantJids } from "../../utils/participantIdentity.js";

export default {
  name: "mute",
  description: "Silencia um membro e apaga as novas mensagens dele no grupo.",
  commands: ["mute", "mutar"],
  usage: `${PREFIX}mute @membro ou responda à mensagem`,
  handle: async (context) => {
    const { remoteJid, socket, sendSuccessReply, getGroupMetadata } = context;
    const metadata = await getGroupMetadata();
    const target = findCommandTarget(metadata, context);
    if (!target) {
      throw new InvalidParameterError("Marque um membro do grupo ou responda à mensagem dele.");
    }
    if (target.admin || isProtectedParticipant(socket, metadata, target)) {
      throw new DangerError("Este membro está protegido.");
    }

    const identities = getParticipantJids(target);
    if (checkIfMemberIsMuted(remoteJid, ...identities)) {
      throw new WarningError("Este membro já está silenciado.");
    }

    muteMember(remoteJid, ...identities);
    await sendSuccessReply("Membro silenciado. As novas mensagens dele serão apagadas.");
  },
};
