import { PREFIX } from "../../../config.js";
import { handleFun } from "../../../fun/index.js";

export default {
  name: "abracar", category: "brincadeiras",
  description: "Brincadeira do grupo: abracar",
  commands: ["abracar","abraca","abraco","abracos"], usage: PREFIX + "abracar @pessoa",
  handle: handleFun,
};
