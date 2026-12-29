import { execFileAsync, ensureDependencies, projectRoot } from "./dependencies.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";

async function git(root, args) {
  return (await execFileAsync("git", args, {
    cwd: root,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    timeout: 30000,
    maxBuffer: 4 * 1024 * 1024,
    windowsHide: true,
  })).stdout.trim();
}

async function ancestor(root, before, after) {
  try {
    await git(root, ["merge-base", "--is-ancestor", before, after]);
    return true;
  } catch (error) {
    if (error.code === 1) return false;
    throw error;
  }
}

export function isPersistentFile(file) {
  return file === ".env" ||
    (file.startsWith(".env.") && file !== ".env.example") ||
    (file.startsWith("database/") && file !== "database/.gitkeep") ||
    /^assets\/(?:auth\/(?!\.gitkeep$)|temp\/|local\/)/.test(file);
}

export async function findUpdate(root = projectRoot) {
  let upstream;
  try {
    upstream = await git(root, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"]);
    if (!upstream.startsWith("origin/")) throw new Error("Sem origin.");
  } catch {
    return { status: "unavailable", message: "Atualizacao automatica precisa de um clone Git com origin e branch acompanhada." };
  }

  if (await git(root, ["status", "--porcelain", "--untracked-files=normal"])) {
    return { status: "dirty", message: "Ha alteracoes locais no codigo. Atualizacao adiada para preservar esses arquivos." };
  }

  await git(root, ["fetch", "--quiet", "--no-tags", "origin"]);
  const from = await git(root, ["rev-parse", "HEAD"]);
  const to = await git(root, ["rev-parse", "@{upstream}"]);
  if (from === to) return { status: "current" };
  if (await ancestor(root, to, from)) return { status: "ahead", message: "Este clone tem commits locais ainda nao publicados." };
  if (!await ancestor(root, from, to)) {
    return { status: "diverged", message: "Os historicos local e remoto divergiram. Resolva os commits antes de atualizar." };
  }
  const changed = (await git(root, ["diff", "--name-only", "--no-renames", from, to])).split("\n").filter(Boolean);
  if (changed.some(isPersistentFile)) {
    return { status: "protected", message: "A versao remota altera arquivos de dados locais. Atualizacao automatica interrompida." };
  }
  return { status: "update", from, to, changed };
}

export async function applyUpdate(plan, { root = projectRoot, install = ensureDependencies } = {}) {
  if (plan.status !== "update" || !/^[a-f0-9]{40,64}$/.test(plan.to) || !/^[a-f0-9]{40,64}$/.test(plan.from)) {
    throw new Error("Plano de atualizacao invalido.");
  }
  if (plan.changed.some(isPersistentFile)) throw new Error("O plano altera arquivos locais protegidos.");
  if (await git(root, ["rev-parse", "HEAD"]) !== plan.from ||
      await git(root, ["status", "--porcelain", "--untracked-files=normal"])) {
    throw new Error("Os arquivos locais mudaram depois da verificacao; atualizacao adiada.");
  }
  await git(root, ["merge", "--ff-only", "--no-edit", plan.to]);
  try {
    await install(root);
  } catch (error) {
    // --keep recusa sobrescrever alteracoes locais e preserva dados ignorados.
    await git(root, ["reset", "--keep", plan.from]);
    await install(root);
    throw new Error(`A nova versao nao foi instalada; a versao anterior foi restaurada. ${error.message}`);
  }
  return plan.to;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const checkOnly = process.argv.includes("--check");
  findUpdate().then(async (plan) => {
    if (plan.status === "update") {
      if (checkOnly) console.log(`Nova versao: ${plan.to.slice(0, 8)}`);
      else console.log(`Atualizado: ${(await applyUpdate(plan)).slice(0, 8)}`);
    } else {
      console.log(plan.message || "O bot ja esta atualizado.");
    }
  }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
