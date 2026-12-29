import { PREFIX } from "../../../config.js";
import { handleFun } from "../../../fun/index.js";

export default {
  name: "socar", category: "brincadeiras",
  description: "Brincadeira do grupo: socar",
  commands: ["socar","soca","soco","socao"], usage: PREFIX + "socar @pessoa",
  handle: handleFun,
};
