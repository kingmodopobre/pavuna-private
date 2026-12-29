import { PAVUNA_HEADER } from "./branding.js";
import { PREFIX } from "./config.js";

export function menuMessage() {
  return [
    PAVUNA_HEADER,
    "╭─ ⛧ *PAINEL DO GRUPO* ⛧ ─╮",
    "│ *Administração* · a abre · f fecha",
    "│ d apaga a mensagem respondida",
    "│ " + PREFIX + "mute · " + PREFIX + "unmute · " + PREFIX + "rebaixar",
    "│",
    "│ *Dono* · " + PREFIX + "antinuke · " + PREFIX + "promover · " + PREFIX + "ban",
    "│",
    "│ *Figurinhas* · " + PREFIX + "sticker · ,tk · " + PREFIX + "roubo",
    "│ *Utilidades* · " + PREFIX + "perfil · " + PREFIX + "ping",
    "│",
    "│ *Lista completa* · " + PREFIX + "comandos",
    "╰─ ━━━━━━━━━━━━━━━ ─╯",
  ].join("\n");
}
