import { PREFIX } from "../../config.js";
import { InvalidParameterError, WarningError } from "../../errors/index.js";
import { checkIfMemberIsMuted, unmuteMember } from "../../utils/database.js";
import { findCommandTarget, getParticipantJids } from "../../utils/participantIdentity.js";

export default {
  name: "unmute",
  description: "Para de apagar as mensagens de um membro silenciado.",
  commands: ["unmute", "desmutar"],
  usage: `${PREFIX}unmute @membro ou responda à mensagem`,
  handle: async (context) => {
    const { remoteJid, sendSuccessReply, getGroupMetadata } = context;
    const metadata = await getGroupMetadata();
    const target = findCommandTarget(metadata, context);
    if (!target) {
      throw new InvalidParameterError("Marque um membro do grupo ou responda à mensagem dele.");
    }

    const identities = getParticipantJids(target);
    if (!checkIfMemberIsMuted(remoteJid, ...identities)) {
      throw new WarningError("Este membro não está silenciado.");
    }

    unmuteMember(remoteJid, ...identities);
    await sendSuccessReply("O membro pode voltar a enviar mensagens.");
  },
};
