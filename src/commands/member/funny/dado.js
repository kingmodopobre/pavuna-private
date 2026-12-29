import { PREFIX } from "../../../config.js";
import { handleFun } from "../../../fun/index.js";

export default {
  name: "dado", category: "brincadeiras",
  description: "Brincadeira do grupo: dado",
  commands: ["dado","dice"], usage: PREFIX + "dado 3",
  handle: handleFun,
};
