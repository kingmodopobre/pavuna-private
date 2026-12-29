import assert from "node:assert/strict";
import { test } from "node:test";
import { access, copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import webp from "node-webpmux";
import menuCommand from "../commands/admin/menu.js";
import { getMenuBannerPath } from "../branding.js";
import { extractDataFromMessage, findCommandImport, baileysIs } from "../utils/index.js";
import { checkPermission, verifyPrefix } from "../middlewares/index.js";
import { fromSmallCaps } from "../utils/styledText.js";

function groupMessage(text, quotedMessage) {
  return {
    key: { remoteJid: "120363000000000001@g.us", participant: "5511999999999@s.whatsapp.net" },
    pushName: "Estrela",
    message: quotedMessage ? {
      extendedTextMessage: { text, contextInfo: { quotedMessage } },
    } : { conversation: text },
  };
}

test("tk without a prefix routes to the existing member sticker command", async () => {
  for (const text of ["tk", "TK", "  tk  ", ",tk", "$tk", "$roubo"]) {
    const parsed = extractDataFromMessage(groupMessage(text, { stickerMessage: {} }));
    assert(verifyPrefix(parsed.prefix, parsed.remoteJid), text);
    const result = await findCommandImport(parsed.commandName);
    assert.equal(result.type, "member", text);
    assert.equal(result.command.name, "tk", text);
    assert.deepEqual(parsed.args, [], text);
  }
});

test("ordinary conversation and private messages do not accidentally become a tk shortcut", () => {
  for (const text of ["eu usei tk", "tk outra coisa", "tks", "A"]) {
    const parsed = extractDataFromMessage(groupMessage(text));
    assert.equal(verifyPrefix(parsed.prefix, parsed.remoteJid), false, text);
  }
  const message = groupMessage("tk");
  message.key.remoteJid = "5511999999999@s.whatsapp.net";
  const parsed = extractDataFromMessage(message);
  assert.equal(verifyPrefix(parsed.prefix, parsed.remoteJid), false);
});

test("replying with bare tk returns a valid sticker with the sender name and the original animation mode", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "pavuna-tk-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const sample = fileURLToPath(new URL("../../assets/samples/sample-sticker.webp", import.meta.url));
  const inputPath = path.join(directory, "quoted-sticker.webp");
  await copyFile(sample, inputPath);
  const input = new webp.Image();
  await input.load(sample);
  const message = groupMessage("tk", { stickerMessage: { url: "https://example.invalid/sticker" } });
  const parsed = extractDataFromMessage(message);
  const { command } = await findCommandImport(parsed.commandName);
  let delivered;
  await command.handle({
    ...parsed,
    webMessage: message,
    isSticker: baileysIs(message, "sticker"),
    downloadSticker: async () => inputPath,
    sendWaitReact: async () => {},
    sendSuccessReact: async () => {},
    sendStickerFromBuffer: async (buffer, quoted, animated) => { delivered = { buffer, quoted, animated }; },
  });
  assert(delivered?.buffer?.length > 0);
  const output = new webp.Image();
  await output.load(delivered.buffer);
  const metadata = JSON.parse(output.exif.subarray(22).toString("utf8"));
  assert.equal(metadata["sticker-pack-name"], "Estrela");
  assert.equal(metadata["sticker-pack-publisher"], "");
  assert.equal(Boolean(output.hasAnim), Boolean(input.hasAnim));
  assert.equal(Boolean(delivered.animated), Boolean(input.hasAnim));
  assert.equal(delivered.quoted, true);
});

test("all menu aliases send a real image and the selected section within the caption budget", async () => {
  await access(getMenuBannerPath());
  for (const [name, label] of [
    ["menu", "selecione uma categoria"], ["help", "selecione uma categoria"],
    ["menuadm", "administracao"], ["menuadmin", "administracao"],
    ["menudono", "dono"], ["menuowner", "dono"],
    ["menufig", "figurinhas"], ["menufigurinhas", "figurinhas"],
    ["menudl", "downloads"], ["menudownloads", "downloads"],
    ["menubn", "brincadeiras"], ["menubrincadeiras", "brincadeiras"],
    ["menuia", "inteligencia artificial"], ["menuutil", "infos e utilidades"],
    ["menuutils", "infos e utilidades"], ["noprefix", "sem prefixo"],
  ]) {
    const found = await findCommandImport(name);
    assert.equal(found.command.name, "menu", name);
    const sent = [];
    await menuCommand.handle({
      commandName: name,
      sendSuccessReact: async () => {},
      sendImageFromFile: async (file, caption) => { sent.push({ file, caption }); },
    });
    assert.equal(sent.length, 1);
    assert(fromSmallCaps(sent[0].caption).includes(label), name);
    assert(sent[0].caption.includes("✰"), name);
    assert(sent[0].caption.length <= 1000, `${name}: ${sent[0].caption.length}`);
    assert.equal(sent[0].file, getMenuBannerPath());
  }
});

test("every menu and catalog alias requires group administration while tk remains a member command", async () => {
  const webMessage = groupMessage("$menu");
  for (const alias of [...menuCommand.commands, "comandos", "catalogo"]) {
    const { type } = await findCommandImport(alias);
    assert.equal(type, "admin", alias);
    const context = {
      type, webMessage, remoteJid: webMessage.key.remoteJid,
      userLid: webMessage.key.participant,
    };
    for (const [role, allowed] of [[null, false], ["admin", true], ["superadmin", true]]) {
      const socket = { groupMetadata: async () => ({ participants: [{ id: context.userLid, admin: role }] }) };
      assert.equal(await checkPermission({ ...context, socket }), allowed, `${alias}: ${role}`);
    }
    const unavailable = { groupMetadata: async () => { throw new Error("offline"); } };
    assert.equal(await checkPermission({ ...context, socket: unavailable }), false, alias);
  }
  assert.equal((await findCommandImport("tk")).type, "member");
  assert.equal((await findCommandImport("fig")).type, "member");
});
