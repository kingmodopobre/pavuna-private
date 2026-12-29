import assert from "node:assert/strict";
import { test } from "node:test";
import { decorateOutgoingContent, formatPavunaMessage, installMessageBranding, PAVUNA_HEADER } from "../branding.js";

test("ordinary messages and captions receive one decorated header with bold text", () => {
  const formatted = formatPavunaMessage("Bot ativado no grupo!");
  assert(formatted.includes("*Bot ativado no grupo!*"));
  assert(/[✰✦☆]/u.test(formatted));
  assert.equal(formatPavunaMessage(formatted), formatted);
  assert.equal(formatted.split(PAVUNA_HEADER).length - 1, 1);
  const image = Buffer.from("test-image");
  const content = decorateOutgoingContent({ image, caption: "Imagem pronta" });
  assert.equal(content.image, image);
  assert(content.caption.includes("*Imagem pronta*"));
});

test("links, mentions and fenced code remain intact when adding decoration", () => {
  const url = "https://chat.whatsapp.com/EXAMPLE123?x=1&y=2";
  const code = '```javascript\nconst value = "*literal*";\nconsole.log(value);\n```';
  const output = formatPavunaMessage(`Convite: ${url}\nPessoa: @5511999999999\n${code}`);
  assert(output.includes(url));
  assert(output.includes("@5511999999999"));
  assert(output.includes(code));
  assert(output.includes("*Convite:*"));
  assert(!output.includes("*https://"));
});

test("socket branding preserves call options, button parameters, reactions and sticker contents", async () => {
  const calls = [];
  const socket = { sendMessage: async function (...args) { calls.push({ receiver: this, args }); return "sent"; } };
  installMessageBranding(socket);
  installMessageBranding(socket);
  const buttons = [{ name: "cta_copy", buttonParamsJson: '{"copy_code":"https://example.invalid/link"}' }];
  const options = { quoted: { key: { id: "original" } }, messageId: "message-id" };
  assert.equal(await socket.sendMessage("group@g.us", { text: "Copie aqui", interactiveButtons: buttons }, options), "sent");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].receiver, socket);
  assert.equal(calls[0].args[2], options);
  assert.equal(calls[0].args[1].interactiveButtons, buttons);
  assert.equal(calls[0].args[1].text.split(PAVUNA_HEADER).length - 1, 1);
  const sticker = { sticker: Buffer.from("sticker"), isAnimated: true };
  const reaction = { react: { text: "✅", key: { id: "target" } } };
  const revoke = { delete: { id: "target" } };
  for (const payload of [sticker, reaction, revoke]) {
    await socket.sendMessage("group@g.us", payload);
    assert.equal(calls.at(-1).args[1], payload);
  }
});

test("invisible protocol placeholders and blank strings do not turn into visible messages", () => {
  for (const text of ["", " ", "\n", "\u200B", "\u200B\uFEFF"]) {
    assert.equal(formatPavunaMessage(text), text);
    const payload = { text };
    assert.equal(decorateOutgoingContent(payload), payload);
  }
});
