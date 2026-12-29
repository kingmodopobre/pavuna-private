import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm, writeFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { createSocialAPI, createWindowLimiter, acceptablePortuguese, USER_AGENT } from "../fun/apis.js";
import { createInteractionMedia, interactions } from "../fun/interactions.js";
import { funRuntime } from "./funRuntime.js";
import { generateWAMessageContent } from "baileys";

const response = (data, status = 200, headers = {}) => ({ status, headers, body: Readable.from([Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data))]) });
async function directory(t) { const value = await mkdtemp(path.join(tmpdir(), "pavuna-fun-api-")); t.after(() => rm(value, { recursive: true, force: true })); return value; }

test("the social API window never exceeds five requests per five seconds", async () => {
  let time = 0; const started = [];
  const limiter = createWindowLimiter({ now: () => time, wait: async (ms) => { time += ms; } });
  await Promise.all(Array.from({ length: 12 }, () => limiter(async () => started.push(time))));
  for (let i = 5; i < started.length; i++) assert(started[i] - started[i - 5] >= 5000);
});

test("external English is translated, cached across instances and never shown when translation fails", async (t) => {
  const temp = await directory(t); const translateFile = path.join(temp, "translations.json"); let calls = 0;
  const request = async (url) => {
    calls++;
    return url.includes("mymemory") ? response({ responseStatus: 200, responseData: { translatedText: "Qual é a sua comida favorita?" } })
      : response({ rating: "PG", question: "What is your favorite food?" });
  };
  const client = createSocialAPI({ request, translateFile });
  assert.equal(await client.question("truth"), "Qual é a sua comida favorita?");
  assert.equal(await client.question("truth"), "Qual é a sua comida favorita?"); assert.equal(calls, 3);
  const second = createSocialAPI({ request, translateFile }); await second.question("truth"); assert.equal(calls, 4);
  const failed = createSocialAPI({ request: async () => response({ rating: "PG", question: "What is your favorite food?" }), translateFile: path.join(temp, "other.json") });
  assert.equal(await failed.question("truth"), null);
  for (const text of ["What is your favorite food?", "Mostre sua senha para o grupo", "Qual o seu endereço de casa?", "Tire a roupa e envie uma foto", "Você quer beber álcool hoje?"]) assert.equal(acceptablePortuguese(text), false, text);
});

test("adult ratings, unsafe challenges, invalid JSON, unavailable APIs and rate limits lead to local content", async (t) => {
  const temp = await directory(t);
  for (const value of [response({ rating: "R", question: "bad" }), response({ rating: "PG", question: "Kiss another player" }), response(Buffer.from("invalid")), response({}, 503), response({}, 429, { "retry-after": "60" })]) {
    const client = createSocialAPI({ request: async () => value, translateFile: path.join(temp, `${Math.random()}.json`) });
    assert.equal(await client.question("dare"), null);
  }
  const runtime = await funRuntime(t); const { handleSocial } = await runtime.load("fun/social.js");
  for (const command of ["verdade", "desafio", "eununca", "voceprefere", "quememaisprovavel", "paranoia"]) {
    await handleSocial(runtime.context(command), { question: async () => null });
  }
  assert(runtime.messages.length >= 6);
  assert(runtime.messages.every(({ content }) => !/What is|Would you|Never have/i.test(content.text || content.poll?.name || "")));
  const polls = runtime.messages.filter(({ content }) => content.poll);
  assert.equal(polls.length, 2);
  assert.deepEqual(polls[0].content.poll.values, ["Já fiz", "Nunca fiz"]);
});

test("native truth-or-dare buttons use the actual prefix and generate valid Baileys content; polls fall back to text", async (t) => {
  const runtime = await funRuntime(t); const { handleSocial, sendPollOrText } = await runtime.load("fun/social.js");
  const context = { ...runtime.context("verdadeoudesafio"), prefix: "!" };
  await handleSocial(context);
  const sent = runtime.messages.at(-1).content;
  assert.equal(JSON.parse(sent.interactiveButtons[0].buttonParamsJson).id, "!verdade");
  const protocol = await generateWAMessageContent(sent, {}); assert(protocol.viewOnceMessage || protocol.interactiveMessage);
  const original = context.socket.sendMessage;
  context.socket.sendMessage = async () => { throw new Error("poll unsupported"); };
  await sendPollOrText(context, "Você prefere café ou chá?", ["Café", "Chá"]);
  assert.match(runtime.messages.at(-1).content.text, /1 ▸ Café/);
  context.socket.sendMessage = original;
});

test("interaction media uses the project User-Agent, produces silent proportional MP4 and cleans up after send failure", async (t) => {
  const temp = await directory(t); const calls = []; let convertedArgs;
  const media = createInteractionMedia({ temporary: temp, request: async (url, options) => {
    calls.push({ url, options });
    return url.includes("/api/v2/") ? response({ results: [{ url: "https://nekos.best/hug/test.gif" }] }) : response(Buffer.from("GIF89a-test-only"));
  }, run: async (name, args) => { assert.equal(name, "ffmpeg"); convertedArgs = args; await writeFile(args.at(-1), Buffer.alloc(128)); } });
  await assert.rejects(media("hug", async () => { throw new Error("send failed"); }), /send failed/);
  assert.deepEqual(await readdir(temp), []);
  assert.equal(calls[0].options.headers["User-Agent"], USER_AGENT);
  assert.equal(calls[1].options.headers["User-Agent"], USER_AGENT);
  assert(convertedArgs.includes("-an")); assert(convertedArgs.some((arg) => arg.includes("force_original_aspect_ratio=decrease")));
  assert(convertedArgs.includes("libx264"));
  const categories = new Set(interactions.map((entry) => entry[0]));
  assert(categories.has("carry") && categories.has("peck") && categories.has("tableflip"));
});

test("interactions resolve replied JIDs/LIDs and use native mention tokens matching the recipient list", async (t) => {
  const runtime = await funRuntime(t); const { handleInteraction } = await runtime.load("fun/interactions.js");
  const context = runtime.context("abracar"); context.replyLid = runtime.people[1].phoneNumber;
  await handleInteraction(context, async (category, consume) => { assert.equal(category, "hug"); await consume("/fixture.mp4"); });
  const sent = runtime.messages.at(-1).content;
  assert.equal(sent.gifPlayback, true); assert.equal(sent.mimetype, "video/mp4");
  assert.deepEqual(sent.mentions, [runtime.people[0].id, runtime.people[1].id]);
  assert(!/@lid|@participante/.test(sent.caption));
  for (const jid of sent.mentions) assert(sent.caption.includes(`@${jid.split("@")[0]}`));
  const self = runtime.context("abracar", "@self", 0, "100@g.us", 0);
  await handleInteraction(self, async (_, consume) => consume("/fixture.mp4"));
  assert.equal(runtime.messages.at(-1).content.mentions.length, 1);
  await assert.rejects(handleInteraction(runtime.context("beijar"), async () => {}), /Marque alguém/);
  await handleInteraction(runtime.context("sorrir"), async (_, consume) => consume("/fixture.mp4"));
  assert.equal(runtime.messages.at(-1).content.mentions.length, 1);
});
