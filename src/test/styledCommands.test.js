import assert from "node:assert/strict";
import { test } from "node:test";
import { fromSmallCaps, toSmallCaps } from "../utils/styledText.js";
import { extractDataFromMessage, findCommandImport, formatCommand } from "../utils/index.js";
import { menuMessage } from "../menu.js";

test("small-cap command letters round-trip without changing their actual names", () => {
  const alphabet = "abcdefghijklmnopqrstuvwxyz";
  assert.equal(fromSmallCaps(toSmallCaps(alphabet)), alphabet);
  assert.equal(formatCommand(toSmallCaps("menuadm")), "menuadm");
  assert.equal(formatCommand(toSmallCaps("to-image")), "toimage");
});

test("commands copied from every styled menu resolve to real commands", async () => {
  for (const section of ["principal", "admin", "dono", "figurinhas", "downloads", "brincadeiras", "ia", "utilidades", "atalhos"]) {
    const text = menuMessage(section);
    assert(text.includes("*pavuna private*"));
    assert(!text.includes("Pavuna Private"));
    assert(!text.includes("devjv"));
    assert(!text.includes("dev. jv"));
    const commands = [...text.matchAll(/\$([^\s*]+)/gu)].map((match) => match[0]);
    for (const command of commands) {
      const parsed = extractDataFromMessage({ key: { remoteJid: "test@g.us", participant: "111111111@lid" }, message: { conversation: command } });
      assert.equal(parsed.prefix, "$");
      assert((await findCommandImport(parsed.commandName)).command, `${section}: ${command}`);
    }
  }
});

test("the menu reports the group activation flag rather than inventing a network connection state", () => {
  assert(menuMessage("principal", { groupActive: true }).includes("*on* ✅"));
  assert(menuMessage("principal", { groupActive: false }).includes("*off* ⛔"));
});
