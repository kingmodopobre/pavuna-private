import { createHash } from "node:crypto";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { readFile, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const execFileAsync = promisify(execFile);

export async function dependencyFingerprint(root) {
  const hash = createHash("sha256");
  hash.update([process.platform, process.arch, process.versions.modules].join("-"));
  for (const file of ["package.json", "package-lock.json", "scripts/patch-baileys.mjs"]) {
    hash.update(await readFile(path.join(root, file)));
  }
  return hash.digest("hex");
}

export function execute(command, args, root) {
  return new Promise((resolve, reject) => {
    const windowsNpm = process.platform === "win32" && command === "npm";
    const executable = windowsNpm ? process.env.ComSpec || "cmd.exe" : command;
    const parameters = windowsNpm ? ["/d", "/s", "/c", "npm.cmd", ...args] : args;
    const child = spawn(executable, parameters, { cwd: root, stdio: "inherit", windowsHide: true });
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} encerrou com ${signal || code}.`));
    });
  });
}

export async function ensureDependencies(root = projectRoot) {
  const fingerprint = await dependencyFingerprint(root);
  const stamp = path.join(root, "node_modules/.pavuna-termux");
  try {
    await access(path.join(root, "node_modules/baileys/package.json"));
    if ((await readFile(stamp, "utf8")).trim() === fingerprint) return false;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  console.log("[Pavuna] Instalando as dependencias desta versao...");
  await execute("npm", ["ci", "--omit=peer", "--no-audit", "--no-fund", "--allow-git=all"], root);
  // A chamada explicita tambem funciona quando o npm bloqueia lifecycle scripts.
  await execute(process.execPath, ["scripts/patch-baileys.mjs"], root);
  await writeFile(stamp, `${fingerprint}\n`, { mode: 0o600 });
  return true;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  ensureDependencies().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
