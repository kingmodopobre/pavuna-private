import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import "../src/localEnvironment.js";

const envFile = fileURLToPath(new URL("../.env", import.meta.url));
const endpoint = "https://download-tktk-video.drummerduck.com/api/keys";

async function main() {
  if (process.argv[2] !== "--create-key" || process.argv.length !== 3) {
    throw new Error("Uso: node scripts/configure-drummerduck.mjs --create-key");
  }
  let contents = await fs.readFile(envFile, "utf8").catch((error) => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
  const configured = process.env.DRUMMERDUCK_API_KEY?.trim();
  if (configured) {
    console.log("A chave DrummerDuck já está configurada. Nenhuma chave nova foi criada.");
    return;
  }
  const response = await fetch(endpoint, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(30_000),
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ label: "pavuna-private" }),
  });
  if (!response.ok) throw new Error(`Não foi possível criar a chave (HTTP ${response.status}). Tente mais tarde.`);
  const result = await response.json();
  const key = result?.data?.apiKey;
  if (result.ok !== true || typeof key !== "string" || !/^dtv_[\w-]+$/.test(key)) {
    throw new Error("A DrummerDuck não retornou uma chave válida.");
  }
  // Preserve todas as outras variáveis e nunca mostre a chave no terminal.
  contents = contents.replace(/^\s*DRUMMERDUCK_API_KEY\s*=.*(?:\r?\n|$)/gm, "");
  contents += `${contents && !contents.endsWith("\n") ? "\n" : ""}DRUMMERDUCK_API_KEY=${key}\n`;
  await fs.writeFile(envFile, contents, { mode: 0o600 });
  console.log("Chave gratuita criada e salva no .env local, fora do Git. Reinicie o bot para usá-la.");
}

main().catch(() => {
  console.error("Não foi possível configurar a DrummerDuck. Verifique a conexão ou tente mais tarde. O bot também funciona sem chave.");
  process.exitCode = 1;
});
