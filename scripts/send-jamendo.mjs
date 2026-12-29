import { writeFile } from "node:fs/promises";
import "../src/localEnvironment.js";
import { deliveryFile, sealClientId } from "../src/music/device.js";

try {
  const code = process.argv.slice(2).join("");
  const id = process.env.JAMENDO_CLIENT_ID?.trim();
  const packet = sealClientId(code, id);
  await writeFile(deliveryFile, JSON.stringify(packet, null, 2) + "\n");
  console.log("Pacote criptografado pronto para publicar em src/music/jamendo-device.json.");
} catch {
  console.error("Não foi possível preparar a entrega. Confira a chave pública do aparelho e o Client ID local.");
  process.exitCode = 1;
}
