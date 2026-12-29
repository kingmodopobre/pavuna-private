import { PREFIX } from "../../../config.js";
import { musicAliases, musicController } from "../../../music/command.js";

export default {
  name: "musica", commands: musicAliases,
  description: "Pesquisa faixas, mostra créditos e download oficial ou envia áudio local autorizado",
  usage: `${PREFIX}play nome da música`,
  handle: (context) => musicController.handle(context),
};
