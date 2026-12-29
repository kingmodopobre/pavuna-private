import assert from "node:assert/strict";
import { test } from "node:test";
import { Readable } from "node:stream";
import { generateWAMessageContent } from "baileys";
import { createMusicController, musicCaption } from "../music/command.js";
import { MusicError } from "../music/errors.js";
import { createPrivateMusicHandler } from "../music/private.js";
import { extractDataFromMessage } from "../utils/index.js";
import { funRuntime } from "./funRuntime.js";

const track = (id = "1", extra = {}) => ({ source: "jamendo", id, name: `Faixa ${id}`, artist: "Artista de teste", album: "Álbum de teste", duration: 187, releasedate: "2020-01-02", cover: null,
  page: `https://www.jamendo.com/track/${id}`, license: { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" }, download: `https://prod-1.storage.jamendo.com/download/track/${id}/mp32/`, downloadAllowed: true, ...extra });
function harness(extra = {}) {
  let time = 1000; let message = 0; const messages = []; const errors = []; const queries = [];
  const client = { search: async (query) => { queries.push(query); return [track()]; }, info: async (id) => track(id) };
  const library = { search: async () => [], info: async () => null, cover: async () => null, resolve: async () => assert.fail("unexpected local send") };
  const controller = createMusicController({ client, library, now: () => time, log: () => {}, ...extra });
  function context(commandName = "play", fullArgs = "lofi", author = "70001@lid", chat = "100@g.us") {
    const group = chat.endsWith("@g.us");
    return { commandName, fullArgs, prefix: "$", remoteJid: chat, userLid: author,
      webMessage: { key: { remoteJid: chat, ...(group ? { participant: author } : {}), id: `music-${++message}` }, message: { conversation: `$${commandName} ${fullArgs}` } },
      socket: { sendMessage: async (jid, content, options) => messages.push({ jid, content, options }) },
      sendReply: async (text) => messages.push({ jid: chat, content: { text } }),
      sendErrorReply: async (text) => errors.push(text), sendWaitReact: async () => {}, sendSuccessReact: async () => {},
    };
  }
  return { controller, context, messages, errors, queries, advance: (ms = 3001) => { time += ms; } };
}

test("play presents credits and an official download button without fetching remote audio", async () => {
  const h = harness({ request: async () => assert.fail("remote audio must not be fetched") }); const context = h.context();
  await h.controller.handle(context);
  assert.equal(h.errors.length, 0); assert.equal(h.messages.length, 1);
  const { content, options } = h.messages[0];
  assert.match(content.text, /música encontrada/); assert.match(content.text, /Artista de teste/); assert.match(content.text, /3:07/); assert.match(content.text, /02\/01\/2020/);
  assert.match(content.text, /Jamendo/); assert.match(content.text, /CC BY 4.0/);
  assert.equal(options.quoted, context.webMessage); assert.equal(content.audio, undefined);
  assert.equal(JSON.parse(content.interactiveButtons[0].buttonParamsJson).url, track().download);
  const protocol = await generateWAMessageContent(content, {}); assert(protocol.viewOnceMessage || protocol.interactiveMessage);
});

test("tracks without authorization show their official page with no download button", async () => {
  const h = harness({ client: { search: async () => [track("1", { downloadAllowed: false, download: null })] } });
  await h.controller.handle(h.context());
  const content = h.messages[0].content; assert.match(content.text, /Download indisponível/); assert.match(content.text, /jamendo.com\/track\/1/); assert.equal(content.interactiveButtons, undefined);
});

test("a valid image is sent with metadata; unavailable covers and unsupported buttons fall back to text", async () => {
  for (const imageAvailable of [true, false]) {
    let calls = 0;
    const h = harness({ client: { search: async () => [track("1", { cover: "https://usercontent.jamendo.com/?type=album&id=1" })] },
      request: async (url) => { calls++; assert.equal(new URL(url).hostname, "usercontent.jamendo.com"); return { status: imageAvailable ? 200 : 503, headers: { "content-type": "image/jpeg" }, body: Readable.from([Buffer.from([255, 216, 255, 217])]) }; } });
    const context = h.context(); const original = context.socket.sendMessage;
    context.socket.sendMessage = async (jid, content, options) => { if (content.interactiveButtons) throw new Error("unsupported"); return original(jid, content, options); };
    await h.controller.handle(context); assert.equal(h.errors.length, 0); assert.equal(calls, 1);
    assert(h.messages.some(({ content }) => (content.caption || content.text || "").includes("Artista de teste")));
    assert(h.messages.some(({ content }) => (content.text || "").includes(track().download)));
  }
});

test("up to five results use isolated, expiring selections and actual prefix in buttons", async () => {
  let apiCalls = 0;
  const h = harness({ prefixFor: () => "!", client: { search: async () => { apiCalls++; return Array.from({ length: 8 }, (_, i) => track(String(i + 1))); } } });
  await h.controller.handle(h.context());
  const buttons = h.messages[0].content.interactiveButtons; assert.equal(buttons.length, 5);
  const choice = JSON.parse(buttons[1].buttonParamsJson).id; assert(choice.startsWith("!play selecionar "));
  h.advance(); await h.controller.handle(h.context("play", choice.slice("!play ".length), "70002@lid"));
  assert.match(h.errors.at(-1), /não pertence/);
  h.advance(); await h.controller.handle(h.context("play", choice.slice("!play ".length), "70001@lid", "200@g.us"));
  assert.match(h.errors.at(-1), /não pertence/);
  h.advance(); await h.controller.handle(h.context("play", choice.slice("!play ".length)));
  assert(h.messages.at(-1).content.text.includes("Faixa 2")); assert.equal(apiCalls, 1);
  h.advance(61_000); await h.controller.handle(h.context("play", choice.slice("!play ".length)));
  assert.match(h.errors.at(-1), /expirou/);
});

test("buscar musica keeps the existing command parser and never includes its subcommand in the search", async () => {
  const parsed = extractDataFromMessage({ key: { remoteJid: "1@g.us", participant: "70001@lid" }, message: { conversation: "$buscar musica eletrônica" } });
  assert.equal(parsed.commandName, "buscar"); assert.equal(parsed.fullArgs, "musica eletrônica");
  const h = harness(); await h.controller.handle(h.context("buscar", "musica eletrônica")); assert.deepEqual(h.queries, ["eletrônica"]);
  h.advance(); await h.controller.handle(h.context("buscar", "ᴍᴜsɪᴄᴀ piano")); assert.equal(h.queries.at(-1), "piano");
  h.advance(); await h.controller.handle(h.context("buscar", "qualquer coisa")); assert.match(h.errors.at(-1), /buscar musica instrumental/);
});

test("authorized local audio is streamed unchanged with ptt false; playinfo sends only metadata", async () => {
  const local = track("local:own", { source: "local", cover: null, download: null, page: null }); let resolves = 0;
  const h = harness({ client: { search: async () => { throw new MusicError("MISSING_KEY"); } }, library: {
    search: async () => [local], info: async () => local, cover: async () => null,
    resolve: async () => { resolves++; return { ...local, file: "/authorized-library/own.mp3", mime: "audio/mpeg" }; },
  } });
  const context = h.context("musica", "Minha faixa"); await h.controller.handle(context);
  const audio = h.messages.find(({ content }) => content.audio); assert(audio); assert.equal(audio.content.audio.url, "/authorized-library/own.mp3");
  assert.equal(audio.content.ptt, false); assert.equal(audio.options.quoted, context.webMessage); assert.equal(resolves, 1);
  h.advance(); const before = h.messages.filter(({ content }) => content.audio).length;
  await h.controller.handle(h.context("playinfo", "")); assert.equal(h.errors.length, 0); assert.equal(resolves, 1);
  assert.equal(h.messages.filter(({ content }) => content.audio).length, before);
});

test("empty search, nonexistent tracks, invalid keys and send failures produce clean Portuguese errors", async () => {
  const empty = harness(); await empty.controller.handle(empty.context("play", "")); assert.match(empty.errors[0], /\$play instrumental/);
  const missing = harness({ client: { search: async () => [] } }); await missing.controller.handle(missing.context()); assert.match(missing.errors[0], /Não encontrei/);
  const invalid = harness({ client: { search: async () => { throw new MusicError("INVALID_KEY", { apiCode: 5 }); } } }); await invalid.controller.handle(invalid.context());
  assert.match(invalid.errors[0], /configuração/); assert(!/client_id|Bearer|stack|HTTP/.test(invalid.errors[0]));
  const send = harness(); const context = send.context(); context.socket.sendMessage = async () => { throw new Error("private details"); }; context.sendReply = async () => { throw new Error("private details"); };
  await send.controller.handle(context); assert.match(send.errors[0], /WhatsApp/); assert(!send.errors[0].includes("private"));
});

test("requests in separate groups and direct messages work independently; duplicate events and spam are blocked", async () => {
  const h = harness(); const context = h.context();
  await Promise.all([h.controller.handle(context), h.controller.handle(context)]); assert.equal(h.queries.length, 1);
  await h.controller.handle(h.context()); assert.match(h.errors.at(-1), /3 segundos/);
  await h.controller.handle(h.context("play", "artista", "70002@lid", "200@g.us"));
  await h.controller.handle(h.context("play", "instrumental", "70003@lid", "70003@lid"));
  assert.equal(h.queries.length, 3); assert(h.messages.some(({ jid }) => jid === "70003@lid"));
});

test("private dispatcher enables only music member commands and honors the existing prefix", async () => {
  const calls = [];
  const handler = createPrivateMusicHandler({ common: () => ({}), find: async (name) => ({ type: "member", command: { name: "musica", handle: async () => calls.push(name) } }) });
  const dm = (text) => ({ key: { remoteJid: "70001@lid", fromMe: false }, message: { conversation: text } });
  assert.equal(await handler({}, dm("$play lofi")), true); assert.equal(await handler({}, dm("$musica piano")), true);
  assert.equal(await handler({}, dm("$buscar musica instrumental")), true); assert.equal(await handler({}, dm("$playinfo")), true);
  for (const text of ["play lofi", "!play lofi", "$menu", "$brat texto", "$tiktok link", "$exec test"]) assert.equal(await handler({}, dm(text)), false);
  assert.deepEqual(calls, ["play", "musica", "buscar", "playinfo"]);
});

test("group admin-only settings continue to block member music commands", async (t) => {
  const runtime = await funRuntime(t); const db = await runtime.load("utils/database.js"); const { dynamicCommand } = await runtime.load("utils/dynamicCommand.js");
  db.activateOnlyAdmins("100@g.us");
  await dynamicCommand(runtime.context("play", "instrumental", 0), Date.now());
  assert.match(runtime.messages.at(-1).content.text, /Somente administradores/);
});

test("metadata caption includes required credits without generic explanation footers", () => {
  const text = musicCaption(track()); assert(text.startsWith("☠")); assert(text.includes("CC BY 4.0")); assert(text.includes(track().page));
  assert(!/Todos os integrantes|Sorteio do dia|é brincadeira/i.test(text));
});

test("reaching the selection limit does not evict another user's still-valid choices", async () => {
  const h = harness({ client: { search: async () => [track("1"), track("2")] } });
  let firstChoice;
  for (let index = 0; index < 500; index++) {
    await h.controller.handle(h.context("play", "lofi", `${80000 + index}@lid`));
    if (index === 0) firstChoice = JSON.parse(h.messages[0].content.interactiveButtons[1].buttonParamsJson).id.slice("$play ".length);
  }
  await h.controller.handle(h.context("play", "lofi", "99000@lid")); assert.match(h.errors.at(-1), /muitas pesquisas/);
  h.advance(); await h.controller.handle(h.context("play", firstChoice, "80000@lid"));
  assert(h.messages.at(-1).content.text.includes("Faixa 2"));
});
