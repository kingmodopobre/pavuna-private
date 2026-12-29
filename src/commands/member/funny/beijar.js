import { PREFIX } from "../../../config.js";
import { handleFun } from "../../../fun/index.js";

export default {
  name: "beijar", category: "brincadeiras",
  description: "Brincadeira do grupo: beijar",
  commands: ["beijar","beija","beijo","kiss"], usage: PREFIX + "beijar @pessoa",
  handle: handleFun,
};
