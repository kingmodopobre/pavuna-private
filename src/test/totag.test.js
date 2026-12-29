import assert from "node:assert/strict";
import { test } from "node:test";
import hideTag from "../commands/admin/hide-tag.js";
import { extractDataFromMessage, findCommandImport } from "../utils/index.js";
import { checkPermission, verifyPrefix } from "../middlewares/index.js";

const group = "120363000000000005@g.us";
const sender = "5511999999999@s.whatsapp.net";
const message = (text) => ({ key: { remoteJid: group, participant: sender }, message: { conversation: text } });

test("standalone t is an administrator command and ordinary messages do not invoke it", async () => {
  for (const text of ["t", "$t", "$totag", "$hide-tag", "$to-tag"]) {
    const parsed = extractDataFromMessage(message(text));
    assert(verifyPrefix(parsed.prefix, group), text);
    const found = await findCommandImport(parsed.commandName);
    assert.equal(found.type, "admin", text);
    assert.equal(found.command.name, "hide-tag", text);
    for (const [admin, allowed] of [[null, false], ["admin", true]]) {
      const socket = { groupMetadata: async () => ({ participants: [{ id: sender, admin }] }) };
      assert.equal(await checkPermission({ ...parsed, webMessage: message(text), socket, type: found.type }), allowed);
    }
  }
  for (const text of ["T", "t texto", "vamos mandar t", "teste"]) {
    const parsed = extractDataFromMessage(message(text));
    assert.equal(verifyPrefix(parsed.prefix, group), false, text);
  }
});

test("t places every participant in mentions without printing their names or identifiers", async () => {
  const sent = [];
  const participants = [
    { id: "111111111@lid", phoneNumber: "5511111111111@s.whatsapp.net", name: "Alice" },
    { id: "222222222@s.whatsapp.net", name: "Bruno" },
    { lid: "333333333@lid", name: "Carla" },
    { id: "111111111:2@lid" },
    { id: "invalid" },
  ];
  await hideTag.handle({ remoteJid: group, socket: { groupMetadata: async () => ({ participants }) },
    fullArgs: "", sendReact: async () => {}, sendText: async (text, mentions) => sent.push({ text, mentions }),
  });
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].mentions, ["111111111@lid", "222222222@s.whatsapp.net", "333333333@lid"]);
  for (const item of ["Alice", "Bruno", "Carla", "111111111", "222222222", "333333333", "@lid", "@s.whatsapp.net"]) {
    assert(!sent[0].text.includes(item), item);
  }
});

test("totag prefers an explicit announcement and can also repeat the replied text", async () => {
  for (const [fullArgs, replyText, expected] of [["  aviso novo  ", "aviso antigo", "aviso novo"], ["", "  texto respondido  ", "texto respondido"]]) {
    let sent;
    await hideTag.handle({ remoteJid: group, socket: { groupMetadata: async () => ({ participants: [{ id: sender }] }) },
      fullArgs, replyText, sendReact: async () => {}, sendText: async (text, mentions) => { sent = { text, mentions }; },
    });
    assert.equal(sent.text, expected);
    assert.deepEqual(sent.mentions, [sender]);
  }
});

test("totag rejects private chats before looking up members", async () => {
  await assert.rejects(hideTag.handle({ remoteJid: sender, socket: { groupMetadata: async () => assert.fail("Not a group") } }), /dentro de um grupo/);
});
