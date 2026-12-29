import {
  createCipheriv, createDecipheriv, createHash, createPrivateKey, createPublicKey,
  diffieHellman, generateKeyPairSync, hkdfSync, randomBytes,
} from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const deviceFile = fileURLToPath(new URL("../../database/jamendo-device.pk8", import.meta.url));
export const deliveryFile = fileURLToPath(new URL("./jamendo-device.json", import.meta.url));
const purpose = Buffer.from("pavuna-private/jamendo-client-id/v1");

function publicBytes(key) {
  return Buffer.from(key.export({ format: "jwk" }).x, "base64url");
}

function publicKey(bytes) {
  return createPublicKey({
    key: { kty: "OKP", crv: "X25519", x: bytes.toString("base64url") }, format: "jwk",
  });
}

function deviceCode(bytes) {
  const check = createHash("sha256").update(bytes).digest("hex").slice(0, 8);
  return bytes.toString("hex") + check;
}

function readDevice(file) {
  return createPrivateKey({ key: readFileSync(file), format: "der", type: "pkcs8" });
}

// Só o comando privado do dono cria a chave. O material privado fica fora do Git.
export function getDeviceCode(file = deviceFile) {
  let device;
  try {
    device = readDevice(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    const { privateKey } = generateKeyPairSync("x25519");
    writeFileSync(file, privateKey.export({ format: "der", type: "pkcs8" }), { flag: "wx", mode: 0o600 });
    device = privateKey;
  }
  return deviceCode(publicBytes(createPublicKey(device)));
}

function derive(privateKey, peer, iv) {
  const secret = diffieHellman({ privateKey, publicKey: publicKey(peer) });
  return hkdfSync("sha256", secret, iv, purpose, 32);
}

export function sealClientId(code, clientId) {
  const normalized = code.replace(/\s/g, "").toLowerCase();
  const recipient = Buffer.from(normalized.slice(0, 64), "hex");
  if (!/^[a-f0-9]{72}$/.test(normalized) || deviceCode(recipient) !== normalized) {
    throw new Error("Confira o código público do aparelho.");
  }
  if (!clientId || !/^[a-zA-Z0-9_-]{3,128}$/.test(clientId)) throw new Error("Client ID inválido.");
  const keys = generateKeyPairSync("x25519");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", derive(keys.privateKey, recipient, iv), iv);
  cipher.setAAD(purpose);
  const encrypted = Buffer.concat([cipher.update(clientId, "utf8"), cipher.final()]);
  return {
    version: 1, ephemeral: publicBytes(keys.publicKey).toString("base64url"),
    iv: iv.toString("base64url"), data: encrypted.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
  };
}

// Uma instalação sem chave, pacote inválido ou pacote de outro aparelho fica sem
// a configuração remota. O .env local sempre tem prioridade.
export function readDelivery(file = deviceFile, delivery = deliveryFile) {
  try {
    const device = readDevice(file);
    const envelope = JSON.parse(readFileSync(delivery, "utf8"));
    if (envelope.version !== 1) return;
    const [peer, iv, data, tag] = ["ephemeral", "iv", "data", "tag"]
      .map((field) => Buffer.from(envelope[field], "base64url"));
    if (peer.length !== 32 || iv.length !== 12 || tag.length !== 16 || data.length > 128) return;
    const decipher = createDecipheriv("aes-256-gcm", derive(device, peer, iv), iv, { authTagLength: 16 });
    decipher.setAAD(purpose);
    decipher.setAuthTag(tag);
    const value = Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
    if (/^[a-zA-Z0-9_-]{3,128}$/.test(value)) return value;
  } catch {
    // Nenhum detalhe do pacote ou da chave vai para o console.
    return undefined;
  }
}
