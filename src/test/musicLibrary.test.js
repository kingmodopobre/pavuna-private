import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, mkdir, writeFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createMusicLibrary, inspectLocalAudio } from "../music/library.js";

async function fixture(t) {
  const directory = await mkdtemp(path.join(tmpdir(), "pavuna-local-music-")); t.after(() => rm(directory, { recursive: true, force: true }));
  const root = path.join(directory, "library"); await mkdir(root);
  const audio = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(128)]); await writeFile(path.join(root, "own.mp3"), audio);
  const catalog = (tracks) => writeFile(path.join(root, "catalog.json"), JSON.stringify({ tracks }));
  const entry = { id: "own", name: "Minha canção", artist: "Artista local", album: "Álbum local", file: "own.mp3", authorized: true };
  const library = createMusicLibrary({ root, probe: async () => ({ duration: 187 }) });
  return { directory, root, catalog, entry, library, audio };
}

test("local library includes only explicitly authorized entries and preserves file bytes and format", async (t) => {
  const f = await fixture(t); await f.catalog([f.entry, { ...f.entry, id: "other", authorized: false }]);
  const tracks = await f.library.search("MINHA CANCAO"); assert.equal(tracks.length, 1); assert.equal(tracks[0].id, "local:own");
  const result = await f.library.resolve("local:own"); assert.equal(result.file, path.join(f.root, "own.mp3")); assert.equal(result.mime, "audio/mpeg"); assert.equal(result.duration, 187); assert.equal(result.bytes, f.audio.length);
  await f.catalog([{ ...f.entry, authorized: false }]);
  await assert.rejects(f.library.resolve("local:own"), (error) => error.code === "LOCAL_UNAVAILABLE");
});

test("outside paths and directory junctions cannot expose files beyond the authorized library", async (t) => {
  const f = await fixture(t); const outside = path.join(f.directory, "outside"); await mkdir(outside); await writeFile(path.join(outside, "private.mp3"), f.audio);
  await f.catalog([{ ...f.entry, file: "../outside/private.mp3" }]); await assert.rejects(f.library.resolve("local:own"), (error) => error.code === "LOCAL_UNAVAILABLE");
  await symlink(outside, path.join(f.root, "shortcut"), "junction");
  await f.catalog([{ ...f.entry, file: "shortcut/private.mp3" }]); await assert.rejects(f.library.resolve("local:own"), (error) => error.code === "LOCAL_UNAVAILABLE");
});

test("invalid audio signatures, missing files and oversized files are rejected", async (t) => {
  const f = await fixture(t); await f.catalog([f.entry]);
  await writeFile(path.join(f.root, "own.mp3"), "this is not an audio file");
  await assert.rejects(f.library.resolve("local:own"), (error) => error.code === "LOCAL_INVALID");
  await writeFile(path.join(f.root, "own.mp3"), Buffer.alloc(16 * 1024 * 1024 + 1));
  await assert.rejects(f.library.resolve("local:own"), (error) => error.code === "LOCAL_TOO_LARGE");
  await rm(path.join(f.root, "own.mp3")); await assert.rejects(f.library.resolve("local:own"), (error) => error.code === "LOCAL_UNAVAILABLE");
});

test("FFprobe validates audio while allowing embedded artwork and rejecting actual video", async () => {
  const run = async (_name, args) => {
    assert(args.includes("file,pipe"));
    return { stdout: JSON.stringify({ streams: [{ codec_type: "audio", codec_name: "mp3" }, { codec_type: "video", codec_name: "mjpeg", disposition: { attached_pic: 1 } }], format: { duration: "187" } }) };
  };
  assert.equal((await inspectLocalAudio("/local/file.mp3", run)).duration, 187);
  await assert.rejects(inspectLocalAudio("/local/file.mp3", async () => ({ stdout: JSON.stringify({ streams: [{ codec_type: "audio", codec_name: "aac" }, { codec_type: "video", codec_name: "h264" }], format: { duration: "187" } }) })), (error) => error.code === "LOCAL_INVALID");
});
