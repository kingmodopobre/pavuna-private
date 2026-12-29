import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileAsync } from "./dependencies.mjs";
import { applyUpdate, findUpdate } from "./git-update.mjs";
import { runSupervisor } from "./supervisor.mjs";

async function git(root, ...args) {
  return (await execFileAsync("git", args, { cwd: root, windowsHide: true })).stdout.trim();
}

async function fixture(t) {
  const root = await mkdtemp(path.join(tmpdir(), "pavuna-update-"));
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const remote = path.join(root, "remote.git");
  const publisher = path.join(root, "publisher");
  const phone = path.join(root, "phone");
  await mkdir(publisher);
  await git(root, "init", "--bare", "--initial-branch=main", remote);
  await git(publisher, "init", "--initial-branch=main");
  await git(publisher, "config", "user.name", "Pavuna Test");
  await git(publisher, "config", "user.email", "test@example.invalid");
  await writeFile(path.join(publisher, ".gitignore"), ".env\ndatabase/\nassets/auth/\nassets/local/\nrunning.txt\n");
  await mkdir(path.join(publisher, "src"));
  await writeFile(path.join(publisher, "src/index.js"), 'setInterval(() => {}, 1000);\n');
  await writeFile(path.join(publisher, "version.txt"), "old");
  await git(publisher, "add", ".");
  await git(publisher, "commit", "-m", "Initial version");
  await git(publisher, "remote", "add", "origin", remote);
  await git(publisher, "push", "-u", "origin", "main");
  await git(root, "clone", remote, phone);
  await git(phone, "config", "user.name", "Pavuna Phone Test");
  await git(phone, "config", "user.email", "phone@example.invalid");
  await mkdir(path.join(phone, "database"));
  await mkdir(path.join(phone, "assets/auth/baileys"), { recursive: true });
  await mkdir(path.join(phone, "assets/local"), { recursive: true });
  const persistent = [".env", "database/owner.json", "database/muted.json", "assets/auth/baileys/creds.json", "assets/local/menu-banner.jpg"];
  for (const file of persistent) await writeFile(path.join(phone, file), `local:${file}`);
  const publish = async (value = "new") => {
    await writeFile(path.join(publisher, "version.txt"), value);
    await git(publisher, "add", ".");
    await git(publisher, "commit", "-m", `Publish ${value}`);
    await git(publisher, "push", "origin", "main");
  };
  return { root, remote, publisher, phone, persistent, publish };
}

test("git clone receives a published update and keeps the phone session and settings", async (t) => {
  const f = await fixture(t);
  assert.equal((await findUpdate(f.phone)).status, "current");
  await f.publish();
  const plan = await findUpdate(f.phone);
  assert.equal(plan.status, "update");
  await applyUpdate(plan, { root: f.phone, install: async () => {} });
  assert.equal(await readFile(path.join(f.phone, "version.txt"), "utf8"), "new");
  for (const file of f.persistent) assert.equal(await readFile(path.join(f.phone, file), "utf8"), `local:${file}`);
  assert.equal((await findUpdate(f.phone)).status, "current");
});

test("an edit on the phone blocks automatic updates without overwriting it", async (t) => {
  const f = await fixture(t);
  await f.publish();
  await writeFile(path.join(f.phone, "version.txt"), "phone edit");
  assert.equal((await findUpdate(f.phone)).status, "dirty");
  assert.equal(await readFile(path.join(f.phone, "version.txt"), "utf8"), "phone edit");
});

test("a file edited after checking also prevents applying the update", async (t) => {
  const f = await fixture(t);
  await f.publish();
  const plan = await findUpdate(f.phone);
  await writeFile(path.join(f.phone, "version.txt"), "late edit");
  await assert.rejects(applyUpdate(plan, { root: f.phone, install: async () => {} }), /mudaram/);
  assert.equal(await readFile(path.join(f.phone, "version.txt"), "utf8"), "late edit");
});

test("diverging local commits require manual resolution", async (t) => {
  const f = await fixture(t);
  await f.publish();
  await writeFile(path.join(f.phone, "phone-only.txt"), "commit on phone");
  await git(f.phone, "add", ".");
  await git(f.phone, "commit", "-m", "Local commit");
  assert.equal((await findUpdate(f.phone)).status, "diverged");
});

test("remote commits cannot replace persistent files on the phone", async (t) => {
  const f = await fixture(t);
  await mkdir(path.join(f.publisher, "database"));
  await writeFile(path.join(f.publisher, "database/owner.json"), "remote owner");
  await git(f.publisher, "add", "-f", "database/owner.json");
  await git(f.publisher, "commit", "-m", "Persistent file should be rejected");
  await git(f.publisher, "push", "origin", "main");
  assert.equal((await findUpdate(f.phone)).status, "protected");
  assert.equal(await readFile(path.join(f.phone, "database/owner.json"), "utf8"), "local:database/owner.json");
});

test("a failed dependency installation restores the previous code and preserves local data", async (t) => {
  const f = await fixture(t);
  await f.publish();
  let installs = 0;
  await assert.rejects(applyUpdate(await findUpdate(f.phone), {
    root: f.phone,
    install: async () => { if (++installs === 1) throw new Error("simulated installation failure"); },
  }), /versao anterior foi restaurada/);
  assert.equal(installs, 2);
  assert.equal(await readFile(path.join(f.phone, "version.txt"), "utf8"), "old");
  for (const file of f.persistent) assert.equal(await readFile(path.join(f.phone, file), "utf8"), `local:${file}`);
});

test("the supervisor stops the running process, applies a remote version and requests a reload", async (t) => {
  const f = await fixture(t);
  await f.publish();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  t.after(() => clearTimeout(timeout));
  const messages = [];
  const code = await runSupervisor({
    root: f.phone,
    intervalMs: 50,
    autoUpdate: true,
    install: async () => {},
    signal: controller.signal,
    log: (line) => messages.push(line),
  });
  assert.equal(code, 75);
  assert.equal(await readFile(path.join(f.phone, "version.txt"), "utf8"), "new");
  assert(messages.some((line) => line.includes("Atualizacao concluida")));
});
