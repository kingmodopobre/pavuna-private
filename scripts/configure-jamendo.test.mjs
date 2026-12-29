import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { configureJamendo } from "./configure-jamendo.mjs";

test("saving Jamendo configuration validates the ID and preserves all other environment values", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "pavuna-jamendo-env-")); t.after(() => rm(directory, { recursive: true, force: true }));
  const file = path.join(directory, ".env");
  await writeFile(file, "# Minha configuração\nPAVUNA_BOT_NAME=Meu bot\nexport JAMENDO_CLIENT_ID=previous-test-id\nOTHER_API_KEY=preserve-test-only\n");
  let checked;
  await configureJamendo("new-test-only", { file, validate: async (id) => { checked = id; } });
  const text = await readFile(file, "utf8");
  assert.equal(checked, "new-test-only"); assert(text.includes("PAVUNA_BOT_NAME=Meu bot")); assert(text.includes("OTHER_API_KEY=preserve-test-only"));
  assert.equal((text.match(/JAMENDO_CLIENT_ID=/g) || []).length, 1); assert(text.includes("JAMENDO_CLIENT_ID=new-test-only"));
  await assert.rejects(configureJamendo("bad-test-only", { file, validate: async () => { throw new Error("invalid credential"); } }));
  assert.equal(await readFile(file, "utf8"), text);
});
