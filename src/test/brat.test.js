import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import webp from "node-webpmux";
import { BOT_EMOJI, BOT_NAME, PREFIX } from "../config.js";
import { createZoneBratClient } from "../services/zoneBrat.js";
import { createBratHandler } from "../services/bratCommand.js";
import { extractDataFromMessage, findCommandImport } from "../utils/index.js";
import { loadCommonFunctions } from "../utils/loadCommonFunctions.js";

const fixture = (animated) => readFile(new URL(`./fixtures/brat-${animated ? "animated" : "static"}.webp`, import.meta.url));
const response = (data, status = 200, type = "application/json") => ({ status, headers: { "content-type": type }, body: Readable.from([Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data))]) });
const message = (text, reply) => ({ pushName: "Estrela 🎈", key: { remoteJid: "123@g.us", participant: "70001@lid", id: "brat-test" }, message: { extendedTextMessage: {
  text, ...(reply ? { contextInfo: { quotedMessage: { conversation: reply } } } : {}),
} } });

test("brat aliases remain member commands using the existing prefix and menu", async () => {
  for (const alias of ["brat", "bratvid", "abrat"]) {
    const { type, command } = await findCommandImport(alias);
    assert.equal(type, "member");
    assert(command.usage.startsWith(PREFIX));
    const extracted = extractDataFromMessage(message(`${PREFIX}${alias} hoje não 🎈 & +?`));
    assert.equal(extracted.prefix, PREFIX);
    assert.equal(extracted.commandName, alias);
    assert.equal(extracted.fullArgs, "hoje não 🎈 & +?");
  }
});

for (const animated of [false, true]) {
  test(`Zone ${animated ? "animated" : "static"} preserves emoji, accents, frames and existing metadata`, async () => {
    const input = await fixture(animated);
    const phrase = "hoje não 🎈 & +? / calma  aí\nmeu parceiro";
    const requests = [];
    const client = createZoneBratClient({ request: async (url, options) => {
      requests.push({ url: new URL(url), options });
      return requests.length === 1 ? response({ status: true, imagem: "https://cdn.zone.api.br/test.webp" }) : response(input, 200, "image/webp");
    } });
    let output;
    const handler = createBratHandler({ animated, client });
    const webMessage = message(`${PREFIX}${animated ? "bratvid" : "brat"} ${phrase}`);
    const common = loadCommonFunctions({ webMessage, socket: { sendMessage: async (jid, payload, options) => { output = { jid, payload, options }; } } });
    const context = { ...common, sendWaitReact: async () => {}, sendSuccessReact: async () => {}, sendErrorReply: async (text) => assert.fail(text) };
    await handler(context);
    assert.equal(requests[0].url.searchParams.get("text"), phrase);
    assert.equal(requests[0].url.searchParams.get("animado"), String(animated));
    assert.equal(requests[0].options.signal, requests[1].options.signal);
    assert.equal(requests[1].options.headers, undefined);
    assert.equal(output.jid, webMessage.key.remoteJid);
    assert.deepEqual(output.options.quoted, webMessage);
    assert(Buffer.isBuffer(output.payload.sticker));
    assert.equal(output.payload.isAnimated, animated);
    const original = new webp.Image(); await original.load(input);
    const result = new webp.Image(); await result.load(output.payload.sticker);
    assert.equal(result.hasAnim, animated);
    assert.equal(result.width, 512); assert.equal(result.height, 512);
    if (animated) {
      assert.equal(result.anim.frames.length, original.anim.frames.length);
      for (const [index, frame] of original.anim.frames.entries()) {
        assert.equal(result.anim.frames[index].delay, frame.delay);
        assert.deepEqual(result.anim.frames[index].vp8?.raw || result.anim.frames[index].vp8l?.raw, frame.vp8?.raw || frame.vp8l?.raw);
      }
    } else { assert.deepEqual(result.data.vp8?.raw || result.data.vp8l?.raw, original.data.vp8?.raw || original.data.vp8l?.raw); }
    const metadata = JSON.parse(result.exif.subarray(22).toString("utf8"));
    assert.equal(metadata["sticker-pack-name"], webMessage.pushName);
    assert.equal(metadata["sticker-pack-publisher"], `${BOT_EMOJI} ${BOT_NAME}`);
  });
}

test("typed phrase takes priority; text replies work with only the command; prefix in errors comes from context", async () => {
  const requested = [];
  const client = { create: async (text) => { requested.push(text); return { buffer: await fixture(false), animated: false }; } };
  const handler = createBratHandler({ client });
  const common = { webMessage: message("$brat"), sendWaitReact: async () => {}, sendSuccessReact: async () => {}, sendErrorReply: async (text) => assert.fail(text), sendStickerFromBuffer: async () => {} };
  await handler({ ...common, fullArgs: "digitado 🎈", replyText: "respondido" });
  await handler({ ...common, fullArgs: "", replyText: "respondido\ncom acento é" });
  assert.deepEqual(requested, ["digitado 🎈", "respondido\ncom acento é"]);
  for (const prefix of [PREFIX, "!", "#"]) {
    await assert.rejects(handler({ ...common, fullArgs: " ", replyText: "", prefix }), (error) => error.message.includes(`${prefix}brat hoje não`));
  }
});

test("Zone errors are friendly for invalid JSON, status false, invalid URLs, invalid WebP, unavailable API and rate limits", async () => {
  const cases = [
    [response(Buffer.from("invalid json")), /resposta inválida/],
    [response({ status: false }), /indisponível/],
    [response({ status: true, imagem: "https://127.0.0.1/test" }), /endereço/],
    [response({}, 503), /indisponível/],
    [response({}, 429), /limite/],
  ];
  for (const [result, expected] of cases) {
    const client = createZoneBratClient({ request: async () => result });
    await assert.rejects(client.create("texto"), expected);
  }
  let calls = 0;
  const invalidFile = createZoneBratClient({ request: async () => ++calls === 1
    ? response({ status: true, imagem: "https://cdn.zone.api.br/test" }) : response(Buffer.from("not a WebP"), 200, "image/webp") });
  await assert.rejects(invalidFile.create("texto"), /danificada/);
  const timeout = createZoneBratClient({ request: async () => { const error = new Error("secret internal details"); error.name = "TimeoutError"; throw error; } });
  await assert.rejects(timeout.create("texto"), /15 segundos/);
});

test("concurrent stickers have independent buffers and send failures stay inside the command", async () => {
  const fixtureBuffer = await fixture(false);
  const client = { create: async () => ({ buffer: fixtureBuffer, animated: false }) };
  const sent = [];
  const errors = [];
  const handler = createBratHandler({ client });
  const context = { fullArgs: "hoje não", webMessage: message("$brat hoje não"), sendWaitReact: async () => {}, sendSuccessReact: async () => {}, sendErrorReply: async (text) => errors.push(text) };
  await Promise.all([1, 2, 3].map(() => handler({ ...context, sendStickerFromBuffer: async (buffer) => sent.push(buffer) })));
  assert.equal(sent.length, 3); assert.notEqual(sent[0], sent[1]);
  await handler({ ...context, sendStickerFromBuffer: async () => { throw new Error("internal secret"); } });
  assert.equal(errors.length, 1); assert.match(errors[0], /WhatsApp/); assert(!errors[0].includes("secret"));
});
