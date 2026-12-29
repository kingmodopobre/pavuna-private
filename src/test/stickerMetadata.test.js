import assert from "node:assert/strict";
import { test, mock } from "node:test";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { copyFileSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import webp from "node-webpmux";
import { BOT_EMOJI, BOT_NAME, TEMP_DIR } from "../config.js";
import { createSticker, getRequesterStickerMetadata } from "../services/sticker.js";

test("fig creation keeps the requester in the pack and the balloon bot signature as author", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "pavuna-fig-metadata-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const sample = fileURLToPath(new URL("../../assets/samples/sample-sticker.webp", import.meta.url));
  await mkdir(TEMP_DIR, { recursive: true });
  const input = path.join(directory, "requester-input.webp");
  await copyFile(sample, input);
  const converter = mock.method(childProcess, "exec", (command, callback) => {
    const paths = [...command.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
    copyFileSync(sample, paths.at(-1));
    queueMicrotask(() => callback(null, "", ""));
  });
  syncBuiltinESMExports();
  t.after(() => { converter.mock.restore(); syncBuiltinESMExports(); });
  let metadata;
  await createSticker({
    isImage: true,
    webMessage: { pushName: "  Nome de quem pediu  " },
    userLid: "123456789@lid",
    downloadImage: async () => input,
    sendStickerFromFile: async (file) => {
      const image = new webp.Image();
      await image.load(file);
      metadata = JSON.parse(image.exif.subarray(22).toString("utf8"));
    },
  });
  assert.equal(metadata["sticker-pack-name"], "Nome de quem pediu");
  assert.equal(metadata["sticker-pack-publisher"], `${BOT_EMOJI} ${BOT_NAME}`);
  assert.equal(converter.mock.callCount(), 1);
});

test("requester metadata uses display names and never guesses a name from a phone or LID", () => {
  assert.deepEqual(getRequesterStickerMetadata({ pushName: " ", notifyName: "  Estrela  " }), { username: "Estrela", botName: "" });
  assert.throws(() => getRequesterStickerMetadata({}), /nome de exibição/);
});
