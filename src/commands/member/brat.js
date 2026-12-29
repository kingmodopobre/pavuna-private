import { PREFIX } from "../../config.js";
import { createBratHandler } from "../../services/bratCommand.js";

export default {
  name: "brat",
  description: "Gera figurinha no estilo brat com o texto informado ou respondido.",
  commands: ["brat"],
  usage: `${PREFIX}brat hoje não`,
  handle: createBratHandler(),
};
