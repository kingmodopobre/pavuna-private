import { formatPavunaMessage } from "../branding.js";
import { ONLY_GROUP_ID } from "../config.js";
import { DangerError } from "../errors/index.js";
import {
  isActiveGroup,
  isActiveGroupRestriction,
  muteMember,
} from "./database.js";
import { isBotAccount, isConfiguredOwner } from "./ownerAccess.js";
import {
  findGroupParticipant,
  getParticipantJids,
  isGroupCreator,
} from "./participantIdentity.js";

export function isProtectedParticipant(socket, metadata, participant) {
  const identities = getParticipantJids(participant);
  return (
    isConfiguredOwner(...identities) ||
    isBotAccount(socket, ...identities) ||
    isGroupCreator(metadata, participant)
  );
}

export async function updateGroupParticipant(socket, remoteJid, participant, action) {
  const result = await socket.groupParticipantsUpdate(
    remoteJid,
    [participant.id],
    action,
  );
  const status = Number(result?.[0]?.status);
  if (!(status >= 200 && status < 300)) {
    throw new DangerError(
      "O WhatsApp recusou a alteração. Verifique se o bot é administrador do grupo.",
    );
  }
}

export async function enforceOwnerModeration({
  socket,
  remoteJid,
  actors,
  action,
  allowMemberMute = false,
}) {
  if (
    !actors.some(Boolean) ||
    isConfiguredOwner(...actors) ||
    isBotAccount(socket, ...actors)
  ) {
    return null;
  }

  const metadata = await socket.groupMetadata(remoteJid);
  const participant = findGroupParticipant(metadata, ...actors);
  if (!participant || isProtectedParticipant(socket, metadata, participant)) {
    return null;
  }

  const admin = participant.admin === "admin";
  if (!admin && !(allowMemberMute && action === "promote")) {
    return null;
  }

  if (admin) {
    await updateGroupParticipant(socket, remoteJid, participant, "demote");
  }

  if (action === "promote") {
    muteMember(remoteJid, ...getParticipantJids(participant));
    return admin
      ? "Promoção reservada ao dono. O responsável foi rebaixado e silenciado."
      : "Promoção reservada ao dono. O responsável foi silenciado.";
  }

  return "Ação de administração reservada ao dono. O responsável foi rebaixado.";
}

export async function handleAntiNuke(socket, event) {
  const { id, author, authorPn, action, participants } = event;
  if (
    !["promote", "demote", "remove"].includes(action) ||
    !id?.endsWith("@g.us") ||
    (ONLY_GROUP_ID && ONLY_GROUP_ID !== id) ||
    !Array.isArray(participants) ||
    !participants.length ||
    !isActiveGroup(id) ||
    !isActiveGroupRestriction(id, "anti-nuke")
  ) {
    return;
  }

  const actors = [author, authorPn];
  if (action === "remove") {
    const actorWasRemoved = participants.some((participant) =>
      findGroupParticipant({ participants: [participant] }, ...actors),
    );
    if (actorWasRemoved) {
      return;
    }
  }

  const response = await enforceOwnerModeration({
    socket,
    remoteJid: id,
    actors,
    action,
  });
  if (response) {
    await socket.sendMessage(id, { text: formatPavunaMessage(response) });
  }
}
