import assert from "node:assert/strict";
import { test } from "node:test";
import { generateWAMessageContent } from "baileys";
import linkCommand from "../commands/admin/link-grupo.js";
import { extractDataFromMessage, findCommandImport } from "../utils/index.js";
import { checkPermission, verifyPrefix } from "../middlewares/index.js";

const group = "120363000000000004@g.us";
const sender = "5511999999999@s.whatsapp.net";
const invite = "https://chat.whatsapp.com/ExampleInviteCode123";

test("l alone resolves to the admin group-link command", async () => {
  const webMessage = { key: { remoteJid: group, participant: sender }, message: { conversation: "l" } };
  const parsed = extractDataFromMessage(webMessage);
  assert(verifyPrefix(parsed.prefix, group));
  const found = await findCommandImport(parsed.commandName);
  assert.equal(found.command.name, "link-grupo");
  assert.equal(found.type, "admin");
  const context = { ...parsed, webMessage, type: found.type };
  for (const [admin, allowed] of [[null, false], ["admin", true]]) {
    const socket = { groupMetadata: async () => ({ participants: [{ id: sender, admin }] }) };
    assert.equal(await checkPermission({ ...context, socket }), allowed);
  }
  for (const text of ["link", "l alguma coisa", "L"]) {
    const other = extractDataFromMessage({ ...webMessage, message: { conversation: text } });
    assert.equal(verifyPrefix(other.prefix, group), false);
  }
});

test("the copy button carries exactly the invite URL and serializes through the installed Baileys", async () => {
  const messages = [];
  const socket = {
    groupInviteCode: async (jid) => { assert.equal(jid, group); return "ExampleInviteCode123"; },
    sendMessage: async (jid, content) => { assert.equal(jid, group); messages.push(content); },
  };
  await linkCommand.handle({ socket, remoteJid: group, sendReact: async () => {}, sendReply: async () => assert.fail("Unexpected fallback"), sendErrorReply: async () => assert.fail("Unexpected error") });
  assert.equal(messages.length, 1);
  const payload = messages[0];
  assert(payload.text.includes(invite));
  assert.equal(payload.interactiveButtons[0].name, "cta_copy");
  assert.equal(JSON.parse(payload.interactiveButtons[0].buttonParamsJson).copy_code, invite);
  const generated = await generateWAMessageContent(payload, {});
  const interactive = generated.interactiveMessage || generated.viewOnceMessage?.message?.interactiveMessage;
  assert(interactive?.nativeFlowMessage);
  const params = JSON.parse(interactive.nativeFlowMessage.buttons[0].buttonParamsJson);
  assert.equal(params.copy_code, invite);
});

test("a rejected native button falls back to the visible link", async () => {
  const replies = [];
  const socket = { groupInviteCode: async () => "ExampleInviteCode123", sendMessage: async () => { throw new Error("Test: native flow unavailable"); } };
  await linkCommand.handle({ socket, remoteJid: group, sendReact: async () => {}, sendReply: async (text) => replies.push(text), sendErrorReply: async () => assert.fail("Unexpected permission error") });
  assert.equal(replies.length, 1);
  assert(replies[0].includes(invite));
});

test("failed invite lookup and private chats never send a bogus invitation", async () => {
  const errors = [];
  const socket = { groupInviteCode: async () => { throw new Error("No admin access"); }, sendMessage: async () => assert.fail("No invitation should be sent") };
  const props = { socket, sendReact: async () => {}, sendReply: async () => assert.fail("No invitation should be sent"), sendErrorReply: async (text) => errors.push(text) };
  await linkCommand.handle({ ...props, remoteJid: group });
  await linkCommand.handle({ ...props, remoteJid: sender });
  assert.equal(errors.length, 2);
  assert(errors[0].includes("administrador"));
  assert(errors[1].includes("dentro de um grupo"));
});
