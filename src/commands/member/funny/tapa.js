import { PREFIX } from "../../../config.js";
import { handleFun } from "../../../fun/index.js";

export default {
  name: "tapa", category: "brincadeiras",
  description: "Brincadeira do grupo: tapa",
  commands: ["tapa"], usage: PREFIX + "tapa @pessoa",
  handle: handleFun,
};
