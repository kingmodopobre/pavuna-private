export function normalizeUserJid(jid) {
  if (typeof jid !== "string") {
    return null;
  }

  const match = /^(\d+)(?::\d+)?@(lid|s\.whatsapp\.net|c\.us)$/.exec(jid);
  if (!match) {
    return null;
  }

  const [, user, server] = match;
  return `${user}@${server === "c.us" ? "s.whatsapp.net" : server}`;
}

export function getParticipantJids(participant) {
  return [participant?.id, participant?.lid, participant?.phoneNumber]
    .map(normalizeUserJid)
    .filter(Boolean);
}

export function findGroupParticipant(metadata, ...jids) {
  const identities = jids.map(normalizeUserJid).filter(Boolean);
  return metadata?.participants?.find((participant) =>
    getParticipantJids(participant).some((jid) => identities.includes(jid)),
  );
}

export function findCommandTarget(metadata, { args, replyLid, webMessage }) {
  const context =
    webMessage?.message?.extendedTextMessage?.contextInfo ??
    webMessage?.message?.imageMessage?.contextInfo ??
    webMessage?.message?.videoMessage?.contextInfo;
  const [mention] = context?.mentionedJid ?? [];
  if (mention || replyLid) {
    return findGroupParticipant(metadata, mention ?? replyLid);
  }

  const [, number] = /^@?(\d+)$/.exec(args?.[0] ?? "") ?? [];
  if (number) {
    return findGroupParticipant(
      metadata,
      `${number}@lid`,
      `${number}@s.whatsapp.net`,
    );
  }
}

export function isGroupCreator(metadata, participant) {
  if (participant?.admin === "superadmin") {
    return true;
  }

  const owners = [metadata?.owner, metadata?.ownerPn].map(normalizeUserJid);
  return getParticipantJids(participant).some((jid) => owners.includes(jid));
}
