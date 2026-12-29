import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, mkdir, copyFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

async function isolated(t) {
  const directory = await mkdtemp(path.join(tmpdir(), "pavuna-owner-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const previous = process.env.PAVUNA_OWNER_LID;
  delete process.env.PAVUNA_OWNER_LID;
  t.after(() => { if (previous === undefined) delete process.env.PAVUNA_OWNER_LID; else process.env.PAVUNA_OWNER_LID = previous; });
  await mkdir(path.join(directory, "src/utils"), { recursive: true });
  await writeFile(path.join(directory, "package.json"), '{"type":"module"}');
  await writeFile(path.join(directory, "src/config.js"), 'export const BOT_LID = "90000@lid";');
  await writeFile(path.join(directory, "src/branding.js"), 'export const formatPavunaMessage = (text) => text;');
  for (const name of ["ownerConfiguration", "ownerAccess", "participantIdentity"]) {
    await copyFile(new URL(`../utils/${name}.js`, import.meta.url), path.join(directory, `src/utils/${name}.js`));
  }
  const configuration = await import(pathToFileURL(path.join(directory, "src/utils/ownerConfiguration.js")));
  const access = await import(pathToFileURL(path.join(directory, "src/utils/ownerAccess.js")));
  const sent = [];
  const socket = { sendMessage: async (jid, payload) => sent.push({ jid, ...payload }) };
  return { ...configuration, ...access, socket, sent };
}
function message(remoteJid, text = "king private", alt) {
  return { key: { remoteJid, remoteJidAlt: alt, fromMe: false }, message: { conversation: text } };
}

test("owner phone activation learns the authenticated LID and grants group access after restart", async (t) => {
  const c = await isolated(t);
  c.setLocalOwner("5511999990001");
  assert.equal(c.hasOwnerActivation(null), false);
  c.socket.signalRepository = { lidMapping: { getLIDForPN: async (phone) => {
    assert.equal(phone, "5511999990001@s.whatsapp.net"); return "70001@lid";
  } } };
  assert.equal(await c.handleOwnerActivation(c.socket, message("70001@lid", "  KING   Private \n")), true);
  assert.match(c.sent[0].text, /Acesso de dono ativado/);
  assert.equal(c.hasOwnerActivation(c.getOwnerConfiguration()), true);
  assert.equal(c.isConfiguredOwner("70001:2@lid"), true);
  const webMessage = { key: { remoteJid: "123@g.us", participant: "70001@lid" } };
  assert.equal(c.isBotOwner({ userLid: "70001@lid", webMessage }), true);
  assert.equal(c.isBotOwner({ webMessage: { key: { ...webMessage.key, fromMe: true } } }), false);
  c.setLocalOwner("5511999990002");
  assert.equal(c.isConfiguredOwner("70001@lid"), false);
  assert.equal(c.hasOwnerActivation(c.getOwnerConfiguration()), false);
});

test("owner LID accepts verified phone mapping and alternate message identities", async (t) => {
  const c = await isolated(t);
  c.setLocalOwner("70002@lid");
  c.socket.signalRepository = { lidMapping: { getLIDForPN: async () => "70002@lid" } };
  await c.handleOwnerActivation(c.socket, message("5511999990002@s.whatsapp.net"));
  assert.match(c.sent.at(-1).text, /Acesso de dono ativado/);
  assert.equal(c.isConfiguredOwner("5511999990002@s.whatsapp.net"), true);
  c.setLocalOwner("5511999990003");
  await c.handleOwnerActivation(c.socket, message("70003@lid", "king private", "5511999990003@s.whatsapp.net"));
  assert.equal(c.isConfiguredOwner("70003@lid"), true);
});

test("unknown accounts, mapping failures and matching numeric parts never gain owner access", async (t) => {
  const c = await isolated(t);
  c.setLocalOwner("5511999990001");
  for (const mapping of [async () => null, async () => "99999@lid", async () => { throw new Error("offline"); }]) {
    c.socket.signalRepository = { lidMapping: { getLIDForPN: mapping } };
    await c.handleOwnerActivation(c.socket, message("5511999990001@lid"));
    assert.match(c.sent.at(-1).text, /não corresponde/);
    assert.equal(c.hasOwnerActivation(c.getOwnerConfiguration()), false);
    assert.equal(c.isBotOwner({ userLid: "5511999990001@lid" }), false);
  }
  assert.equal(await c.handleOwnerActivation(c.socket, message("123@g.us")), false);
  assert.equal(await c.handleOwnerActivation(c.socket, { ...message("70001@lid"), key: { remoteJid: "70001@lid", fromMe: true } }), false);
  assert.equal(await c.handleOwnerActivation(c.socket, message("70001@lid", "not the activation phrase")), false);
});

test("missing owner receives a useful private reply without registering the sender", async (t) => {
  const c = await isolated(t);
  await c.handleOwnerActivation(c.socket, message("70001@lid"));
  assert.match(c.sent[0].text, /ainda não foi cadastrado/);
  assert.equal(c.getOwnerConfiguration(), null);
});
