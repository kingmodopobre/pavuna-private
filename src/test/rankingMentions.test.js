import assert from "node:assert/strict";
import { test } from "node:test";
import { funRuntime } from "./funRuntime.js";
import { generateWAMessageContent } from "baileys";

test("rank is a random top three with percentages and native mentions matching actual group members", async (t) => {
  const runtime = await funRuntime(t); const { handleRanking } = await runtime.load("fun/rankings.js");
  // O WhatsApp normalmente não inclui nomes no groupMetadata.
  for (const person of runtime.people) delete person.notify;
  await handleRanking(runtime.context("rankbonitos"));
  const { text, mentions } = runtime.messages.at(-1).content;
  assert.match(text, /top 3/); assert(!text.includes("@participante"));
  assert.equal(mentions.length, 3); assert.equal(new Set(mentions).size, 3);
  assert.equal((text.match(/\*\d+%\*/g) || []).length, 3);
  for (const jid of mentions) {
    assert(runtime.people.some((person) => person.phoneNumber === jid || person.id === jid));
    assert(text.includes(`@${jid.split("@")[0]}`));
  }
  const protocol = await generateWAMessageContent({ text, mentions }, {});
  assert.deepEqual(protocol.extendedTextMessage.contextInfo.mentionedJid, mentions);
});

test("groups with fewer than three members use only available members and LID-only data remains mentionable", async (t) => {
  const runtime = await funRuntime(t); const { handleRanking } = await runtime.load("fun/rankings.js");
  runtime.people.splice(2);
  for (const person of runtime.people) { delete person.notify; delete person.phoneNumber; }
  await handleRanking(runtime.context("rankengracados"));
  const { text, mentions } = runtime.messages.at(-1).content;
  assert.equal(mentions.length, 2); assert.equal((text.match(/\*\d+%\*/g) || []).length, 2);
  for (const jid of mentions) { assert(jid.endsWith("@lid")); assert(text.includes(`@${jid.split("@")[0]}`)); }
});
