import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pathToFileURL } from "node:url";
import { getDeviceCode, sealClientId, readDelivery } from "../music/device.js";
import { funRuntime } from "./funRuntime.js";

test("Jamendo delivery survives restarts, rejects wrong devices, transcription errors and modified packets", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "pavuna-delivery-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const first = path.join(root, "phone.pk8");
  const second = path.join(root, "other.pk8");
  const delivery = path.join(root, "delivery.json");
  const code = getDeviceCode(first);
  assert.equal(getDeviceCode(first), code);
  assert.notEqual(getDeviceCode(second), code);
  assert.throws(() => sealClientId(code.slice(0, -1) + (code.endsWith("a") ? "b" : "a"), "test-client"));
  const packet = sealClientId(code, "test-client");
  assert(!JSON.stringify(packet).includes("test-client"));
  await writeFile(delivery, JSON.stringify(packet));
  assert.equal(readDelivery(first, delivery), "test-client");
  assert.equal(readDelivery(second, delivery), undefined);
  assert.equal(readDelivery(path.join(root, "new.pk8"), delivery), undefined);
  const replacement = sealClientId(code, "replacement");
  await writeFile(delivery, JSON.stringify({ ...packet, tag: replacement.tag }));
  assert.equal(readDelivery(first, delivery), undefined);
  await writeFile(delivery, "not-json");
  assert.equal(readDelivery(first, delivery), undefined);
});

test("only the activated owner in a direct chat can request the public code, and a new process uses its delivery", async (t) => {
  const f = await funRuntime(t);
  const { setLocalOwner, getOwnerConfiguration, activateConfiguredOwner } = await f.load("utils/ownerConfiguration.js");
  const { onMessagesUpsert } = await f.load("middlewares/onMesssagesUpsert.js");
  const jid = f.people[0].id;
  setLocalOwner(jid);
  const dm = (remoteJid, text, fromMe = false) => onMessagesUpsert({
    socket: f.socket,
    messages: [{ key: { remoteJid, fromMe, id: "msg-1" }, messageTimestamp: Math.floor(Date.now() / 1000), message: { conversation: text } }],
  });
  await dm(jid, "$chavebot");
  activateConfiguredOwner(getOwnerConfiguration());
  await dm(f.people[1].id, "$chavebot");
  await dm(jid, "!chavebot");
  await dm(jid, "$chavebot", true);
  const { handleDeviceCode } = await f.load("music/private.js");
  assert.equal(await handleDeviceCode(f.socket, f.context("chavebot").webMessage), false);
  assert.equal(f.messages.length, 0);
  await dm(jid, "$chavebot");
  assert.equal(f.messages.length, 1);
  const code = f.messages[0].content.text.match(/[a-f0-9]{24}/g).join("\n");
  const device = path.join(f.directory, "database/jamendo-device.pk8");
  assert.equal(code.replace(/\s/g, ""), getDeviceCode(device));
  assert(!f.messages[0].content.text.includes((await readFile(device)).toString("base64")));
  const delivery = path.join(f.directory, "src/music/jamendo-device.json");
  await writeFile(delivery, JSON.stringify(sealClientId(code, "phone-test-id")));
  const original = process.env.JAMENDO_CLIENT_ID;
  t.after(() => {
    if (original === undefined) delete process.env.JAMENDO_CLIENT_ID;
    else process.env.JAMENDO_CLIENT_ID = original;
  });
  delete process.env.JAMENDO_CLIENT_ID;
  const serviceUrl = pathToFileURL(path.join(f.directory, "src/services/jamendo.js"));
  serviceUrl.search = "?restart";
  const service = await import(serviceUrl);
  const calls = [];
  const client = service.createJamendoClient({ request: async (url) => {
    calls.push(new URL(url).searchParams.get("client_id"));
    const json = JSON.stringify({ headers: { code: 0, status: "success" }, results: [] });
    return { status: 200, headers: {}, body: Readable.from([Buffer.from(json)]) };
  } });
  await client.search("lofi");
  process.env.JAMENDO_CLIENT_ID = "manual-test-id";
  await client.search("lofi");
  assert.deepEqual(calls, ["phone-test-id", "manual-test-id"]);
});
