import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeUserJid } from "./participantIdentity.js";

const directory = fileURLToPath(new URL("../../database/", import.meta.url));
const ownerFile = path.join(directory, "owner.json");
const activationFile = path.join(directory, "owner-activation.json");
const legacyConfigFile = path.join(directory, "config.json");

export function normalizeOwnerIdentity(value) {
  const input = value?.trim().toLowerCase() ?? "";
  if (/^\+?(?:\d|\(\d+\))(?:[\d .-]|\(\d+\))*$/.test(input) && !/[.-]$/.test(input)) {
    const digits = input.replace(/\D/g, "");
    if (/^[1-9]\d{6,14}$/.test(digits)) {
      return `${digits}@s.whatsapp.net`;
    }
  }

  const jid = normalizeUserJid(input);
  return jid === "12345678901234567890@lid" ? null : jid;
}

function readJson(file) {
  let raw;
  try {
    raw = fs.readFileSync(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") {
      return null;
    }
    throw error;
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`O arquivo ${path.basename(file)} não contém JSON válido.`);
  }
}

function writeJson(file, data) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(temporary, `${JSON.stringify(data, null, 2)}\n`, {
      encoding: "utf8",
      flag: "wx",
      mode: 0o600,
    });
    fs.renameSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

function getLocalOwner() {
  const local = readJson(ownerFile);
  if (local === null) {
    return null;
  }

  const jid = typeof local.jid === "string" && normalizeOwnerIdentity(local.jid);
  if (jid !== local.jid || !jid || !local.revision || typeof local.revision !== "string") {
    throw new Error("O cadastro em owner.json está inválido.");
  }
  return { jid, revision: local.revision, source: "local" };
}

export function getOwnerConfiguration() {
  const override = process.env.PAVUNA_OWNER_LID?.trim();
  if (!override) {
    return getLocalOwner();
  }

  const jid = normalizeOwnerIdentity(override);
  if (!jid) {
    throw new Error("PAVUNA_OWNER_LID contém uma identidade inválida.");
  }
  return { jid, revision: "environment", source: "environment" };
}

export function setLocalOwner(value) {
  if (process.env.PAVUNA_OWNER_LID?.trim()) {
    throw new Error("PAVUNA_OWNER_LID tem prioridade. Retire essa variável para usar o cadastro local.");
  }

  const jid = normalizeOwnerIdentity(value);
  if (!jid) {
    throw new Error("Informe um número internacional com DDI ou o identificador que o comando $meu-lid mostrou.");
  }

  if (getLocalOwner()?.jid === jid) {
    return false;
  }

  writeJson(ownerFile, { jid, revision: randomUUID() });
  return true;
}

function sameOwner(first, second) {
  return !!first && !!second && first.jid === second.jid && first.revision === second.revision;
}

export function hasOwnerActivation(owner) {
  if (!owner) return false;
  const activation = readJson(activationFile);
  if (activation || owner.source === "local") {
    return sameOwner(activation, owner);
  }

  return readJson(legacyConfigFile)?.pavuna_owner_activation === owner.jid;
}

export function getActivatedOwnerIdentities(owner = getOwnerConfiguration()) {
  const activation = readJson(activationFile);
  if (!sameOwner(activation, owner)) return [];
  return [owner.jid, ...(Array.isArray(activation.identities) ? activation.identities : [])]
    .map(normalizeUserJid).filter(Boolean);
}

export function activateConfiguredOwner(owner, verifiedIdentities = []) {
  if (!sameOwner(getOwnerConfiguration(), owner)) {
    return false;
  }

  const identities = [...new Set([owner.jid, ...getActivatedOwnerIdentities(owner), ...verifiedIdentities]
    .map(normalizeUserJid).filter(Boolean))];
  writeJson(activationFile, { jid: owner.jid, revision: owner.revision, identities });
  return sameOwner(getOwnerConfiguration(), owner);
}
