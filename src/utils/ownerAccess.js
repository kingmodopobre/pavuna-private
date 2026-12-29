import { formatPavunaMessage } from "../branding.js";
import { BOT_LID } from "../config.js";
import {
  activateConfiguredOwner,
  getOwnerConfiguration,
  getActivatedOwnerIdentities,
  hasOwnerActivation,
} from "./ownerConfiguration.js";
import { normalizeUserJid } from "./participantIdentity.js";

function matchesOwner(owner, ...jids) {
  if (!owner) return false;
  const allowed = [owner.jid, ...getActivatedOwnerIdentities(owner)];
  return jids.map(normalizeUserJid).some((jid) => jid && allowed.includes(jid));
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
  if (typeof text !== "string" || text.trim().replace(/\s+/g, " ").toLowerCase() !== "king private") {
    return false;
  }

  const owner = getOwnerConfiguration();
  const identities = [key.remoteJid, key.remoteJidAlt].map(normalizeUserJid).filter(Boolean);
  let verified = matchesOwner(owner, ...identities);
  // O LID não é um telefone. Consulte o vínculo autenticado do Baileys;
  // nunca compare apenas a parte numérica de identificadores diferentes.
  if (!verified && owner) {
    const mapping = socket.signalRepository?.lidMapping;
    if (typeof mapping?.getLIDForPN === "function") {
      const phones = owner.jid.endsWith("@s.whatsapp.net")
        ? [owner.jid] : identities.filter((jid) => jid.endsWith("@s.whatsapp.net"));
      try {
        for (const phone of phones) {
          const lid = normalizeUserJid(await mapping.getLIDForPN(phone));
          if (lid && (owner.jid === phone ? identities.includes(lid) : owner.jid === lid)) {
            identities.push(phone, lid);
            verified = true;
            break;
          }
        }
      } catch {
        // Sem vínculo verificável, mantenha a permissão fechada.
      }
    }
  }
  if (verified && activateConfiguredOwner(owner, identities)) {
    await socket.sendMessage(key.remoteJid, {
      text: formatPavunaMessage("Acesso de dono ativado."),
    });
  } else {
    await socket.sendMessage(key.remoteJid, {
      text: formatPavunaMessage(owner
        ? "Essa conta ainda não corresponde ao dono cadastrado.\nEnvie $meu-lid aqui e cadastre o identificador no Termux com:\n```\nbash termux.sh dono\n```\nDepois envie *king private* novamente."
        : "O dono ainda não foi cadastrado no aparelho.\nNo Termux, execute:\n```\nbash termux.sh dono\n```\nCadastre sua conta pessoal e envie *king private* novamente."),
    });
  }

  return true;
}
