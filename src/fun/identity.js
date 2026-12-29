import { getParticipantJids, normalizeUserJid } from "../utils/participantIdentity.js";
import { isBotAccount } from "../utils/ownerAccess.js";
import { WarningError } from "../errors/index.js";

export const canonical = (participant) => {
  const jids = getParticipantJids(participant);
  return jids.find((jid) => jid.endsWith("@lid")) || jids[0];
};
export async function participants(context, { includeBot = false } = {}) {
  const metadata = await context.socket.groupMetadata(context.remoteJid);
  const unique = new Map();
  for (const participant of metadata?.participants || []) {
    const id = canonical(participant);
    if (id && (includeBot || !isBotAccount(context.socket, ...getParticipantJids(participant)))) unique.set(id, { ...participant, jid: id });
  }
  return [...unique.values()];
}
export function resolveParticipant(list, ...jids) {
  const normalized = jids.map(normalizeUserJid).filter(Boolean);
  return list.find((participant) => getParticipantJids(participant).some((jid) => normalized.includes(jid)));
}
export function author(context, list) {
  const user = resolveParticipant(list, context.userLid, context.webMessage?.key?.participant, context.webMessage?.key?.participantAlt);
  if (!user) throw new WarningError("Não consegui identificar sua conta entre os participantes do grupo.");
  return user;
}
export function targets(context, list) {
  const message = context.webMessage?.message;
  const info = message?.extendedTextMessage?.contextInfo || message?.imageMessage?.contextInfo || message?.videoMessage?.contextInfo;
  const mentioned = info?.mentionedJid || [];
  const selected = mentioned.length ? mentioned : [context.replyLid, info?.participant].filter(Boolean);
  return [...new Map(selected.map((jid) => resolveParticipant(list, jid)).filter(Boolean).map((user) => [user.jid, user])).values()];
}
export function displayName(user, list = []) {
  const display = String(user?.notify || user?.name || user?.verifiedName || "").replace(/[\r\n@*_~`]/g, "").trim();
  return display || `participante ${Math.max(1, list.findIndex((p) => p.jid === user?.jid) + 1)}`;
}
export function label(user) {
  const jid = normalizeUserJid(user?.jid);
  return jid ? `@${jid.split("@")[0]}` : "a pessoa que saiu do grupo";
}
export const mentionIds = (...users) => [...new Set(users.flat().map((user) => typeof user === "string" ? user : user?.jid).filter(Boolean))];
