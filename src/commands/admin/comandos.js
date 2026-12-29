import { fileURLToPath } from "node:url";
import { PREFIX } from "../../config.js";

const catalogPath = fileURLToPath(new URL("../../../COMANDOS.md", import.meta.url));

export default {
  name: "comandos",
  description: "Envia o catálogo de comandos para administradores",
  commands: ["comandos", "catalogo"],
  usage: PREFIX + "comandos",
  /** @param {CommandHandleProps} props */
  handle: async ({ sendDocumentFromFile }) => {
    await sendDocumentFromFile(catalogPath, "text/markdown", "Pavuna Private - Comandos.md");
  },
};
