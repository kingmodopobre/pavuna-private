import { PREFIX } from "../../config.js";
import { createBratHandler } from "../../services/bratCommand.js";

export default {
  name: "bratvid",
  description: "Gera figurinha animada no estilo brat com o texto informado ou respondido.",
  commands: ["bratvid", "abrat"],
  usage: `${PREFIX}bratvid calma ai meu parceiro`,
  handle: createBratHandler({ animated: true }),
};
