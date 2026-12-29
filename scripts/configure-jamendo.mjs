import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import "../src/localEnvironment.js";
import { createJamendoClient } from "../src/services/jamendo.js";

export async function configureJamendo(id, { file = fileURLToPath(new URL("../.env", import.meta.url)), validate } = {}) {
  const value = String(id || "").trim();
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(value) || ["undefined", "null"].includes(value.toLowerCase())) throw new Error("Informe um Client ID válido.");
  await (validate || ((credential) => createJamendoClient({ clientId: () => credential }).search("instrumental")))(value);
  let text = await fs.readFile(file, "utf8").catch((error) => { if (error.code === "ENOENT") return ""; throw error; });
  text = text.replace(/^[ \t]*(?:export[ \t]+)?JAMENDO_CLIENT_ID[ \t]*=.*(?:\r?\n|$)/gm, "");
  text += `${text && !text.endsWith("\n") ? "\n" : ""}JAMENDO_CLIENT_ID=${value}\n`;
  const temporary = `${file}.${randomUUID()}.tmp`;
  try { await fs.writeFile(temporary, text, { mode: 0o600, flag: "wx" }); await fs.rename(temporary, file); }
  finally { await fs.rm(temporary, { force: true }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const id = await prompt.question("Client ID da Jamendo: ");
    await configureJamendo(id);
    console.log("Client ID validado e salvo no .env privado. Reinicie o bot.");
  } catch { console.error("Não foi possível validar e salvar o Client ID. Confira o valor e a conexão."); process.exitCode = 1; }
  finally { prompt.close(); }
}
