import fs from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import "../src/localEnvironment.js";
import { MUSIC_LIBRARY_DIR, validateAudioFile, inspectLocalAudio } from "../src/music/library.js";
import { cleanText } from "../src/music/metadata.js";

async function main() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: {
    name: { type: "string" }, artist: { type: "string" }, album: { type: "string" }, authorized: { type: "boolean" },
  } });
  const catalog = path.join(MUSIC_LIBRARY_DIR, "catalog.json");
  if (positionals[0] === "list") {
    const data = JSON.parse(await fs.readFile(catalog, "utf8").catch((error) => { if (error.code === "ENOENT") return '{"tracks":[]}'; throw error; }));
    for (const track of data.tracks || []) console.log(`${track.id} · ${cleanText(track.artist)} — ${cleanText(track.name)}`);
    return;
  }
  if (positionals[0] !== "add" || positionals.length !== 2 || !values.authorized || !cleanText(values.name) || !cleanText(values.artist)) {
    throw new Error('Uso: node scripts/music-library.mjs add "arquivo.mp3" --name "Faixa" --artist "Artista" --authorized');
  }
  const source = await fs.realpath(positionals[1]); await validateAudioFile(source); const { duration } = await inspectLocalAudio(source);
  await fs.mkdir(MUSIC_LIBRARY_DIR, { recursive: true, mode: 0o700 });
  let data;
  try { data = JSON.parse(await fs.readFile(catalog, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") throw error; data = { tracks: [] }; }
  if (!Array.isArray(data.tracks) || data.tracks.length >= 500) throw new Error("A biblioteca deve ter até 500 faixas e um catálogo válido.");
  const id = randomUUID(); const filename = id + path.extname(source).toLowerCase();
  const destination = path.join(MUSIC_LIBRARY_DIR, filename); const temporary = path.join(MUSIC_LIBRARY_DIR, `${id}.json.tmp`);
  let committed = false;
  try {
    await fs.copyFile(source, destination, constants.COPYFILE_EXCL);
    data.tracks.push({ id, name: cleanText(values.name), artist: cleanText(values.artist), album: cleanText(values.album, "Biblioteca local"), duration, file: filename, authorized: true });
    await fs.writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600, flag: "wx" });
    await fs.rename(temporary, catalog); committed = true;
    console.log(`Faixa adicionada à biblioteca local: ${id}`);
  } finally {
    await fs.rm(temporary, { force: true });
    if (!committed) await fs.rm(destination, { force: true });
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
