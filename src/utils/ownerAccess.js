import { formatPavunaMessage } from "../branding.js";
import { BOT_LID } from "../config.js";
import {
  activateConfiguredOwner,
  getOwnerConfiguration,
  hasOwnerActivation,
} from "./ownerConfiguration.js";
import { normalizeUserJid } from "./participantIdentity.js";

function matchesOwner(owner, ...jids) {
  return !!owner && jids.map(normalizeUserJid).includes(owner.jid);
}

export function isConfiguredOwner(...jids) {
  return matchesOwner(getOwnerConfiguration(), ...jids);
}

export function isBotAccount(socket, ...jids) {
  const botJids = [BOT_LID, socket?.user?.id, socket?.user?.lid]
    .map(normalizeUserJid)
    .filter(Boolean);
  return jids
    .map(normalizeUserJid)
    .some((jid) => jid && botJids.includes(jid));
}

export function isBotOwner({ userLid, webMessage }) {
  const key = webMessage?.key;
  if (key?.fromMe) {
    return false;
  }

  const owner = getOwnerConfiguration();
  const identities = key?.remoteJid?.endsWith("@g.us")
    ? [key.participant, key.participantAlt]
    : [key?.remoteJid, key?.remoteJidAlt];
  return (
    matchesOwner(owner, userLid, ...identities) &&
    hasOwnerActivation(owner)
  );
}

export async function handleOwnerActivation(socket, webMessage) {
  const key = webMessage?.key;
  if (key?.fromMe || !normalizeUserJid(key?.remoteJid)) {
    return false;
  }

  const message = webMessage?.message;
  const text = message?.conversation ?? message?.extendedTextMessage?.text;
  if (text !== "king private") {
    return false;
  }

  const owner = getOwnerConfiguration();
  if (matchesOwner(owner, key.remoteJid, key.remoteJidAlt) && activateConfiguredOwner(owner)) {
    await socket.sendMessage(key.remoteJid, {
      text: formatPavunaMessage("Acesso de dono ativado."),
    });
  }

  return true;
}
