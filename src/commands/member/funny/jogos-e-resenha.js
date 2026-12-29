import { PREFIX } from "../../../config.js";
import { funAliases, handleFun } from "../../../fun/index.js";

const legacy = new Set("abracar abraca abraco abracos beijar beija beijo kiss socar soca soco socao tapa dado dice".split(" "));
export default {
  name: "jogos-e-resenha", category: "brincadeiras",
  description: "Jogos, interações, rankings e resenha do grupo",
  commands: funAliases.filter((alias) => !legacy.has(alias)), usage: `${PREFIX}menubrincadeiras`,
  handle: handleFun,
};
