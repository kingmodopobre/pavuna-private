import { PAVUNA_HEADER, emphasizeMessageLine } from "./branding.js";
import { BOT_EMOJI, BOT_NAME, PREFIX } from "./config.js";

const p = PREFIX;
const closing = "╰━━━━ ⋆｡°✩ ━━━━━";

function block(title, lines) {
  return [`╭━━〔 *${title}* 〕`, ...lines.map((line) => `┃ ${emphasizeMessageLine(line)}`), closing].join("\n");
}

const menus = {
  principal: [
    "˚  ⋆｡˚ ☆  *MENU PRINCIPAL*  ☆ ˚｡⋆  ˚",
    block("★ GRUPO", [
      "a abre · f fecha · d apaga",
      "l — link do grupo com cópia",
      `${p}mute · ${p}unmute · ${p}welcome`,
      `${p}anti-link · ${p}menuadm`,
    ]),
    block("✦ DONO", [
      `${p}on · ${p}off · ${p}ban`,
      `${p}promover · ${p}antinuke`,
      `${p}menudono`,
    ]),
    block("☆ FIGURINHAS", [
      "tk — responda à figurinha",
      `${p}sticker · ${p}to-image · ${p}menufig`,
    ]),
    block("✧ MAIS", [
      `${p}perfil · ${p}ping · ${p}comandos`,
    ]),
  ],
  admin: [
    "˚  ⋆｡˚ ☆  *ADMINISTRAÇÃO*  ☆ ˚｡⋆  ˚",
    block("★ ATALHOS", [
      "a — abrir o grupo",
      "f — fechar o grupo",
      "d — apagar na resposta",
      "l — convite com botão de copiar",
    ]),
    block("✦ MODERAÇÃO", [
      `${p}mute @pessoa · ${p}unmute @pessoa`,
      `${p}rebaixar @pessoa`,
      `${p}warn @pessoa · ${p}unwarn @pessoa`,
      `${p}only-admin 1/0`,
    ]),
    block("☆ FILTROS E AVISOS", [
      `${p}anti-link 1/0 · ${p}anti-call 1/0`,
      `${p}anti-image 1/0 · ${p}anti-video 1/0`,
      `${p}welcome 1/0 · ${p}exit 1/0`,
      `${p}hide-tag texto · ${p}link-grupo`,
    ]),
  ],
  dono: [
    "˚  ⋆｡˚ ☆  *DONO*  ☆ ˚｡⋆  ˚",
    block("★ CONTROLE", [
      `${p}on — ligar no grupo`,
      `${p}off — desligar no grupo`,
      `${p}antinuke 1/0`,
      `${p}get-group-id`,
    ]),
    block("✦ CARGOS", [
      `${p}promover @pessoa`,
      `${p}ban @pessoa`,
    ]),
    block("☆ DO SEU JEITO", [
      `${p}set-menu-image`,
      "↳ responda à imagem do banner",
      `${p}set-spider-api-token token`,
      "↳ configure o token só no privado",
    ]),
  ],
  figurinhas: [
    "˚  ⋆｡˚ ☆  *FIGURINHAS*  ☆ ˚｡⋆  ˚",
    block("★ TK", [
      "Responda a uma figurinha",
      "e mande só *tk*, sem prefixo.",
      "O pacote fica com seu nome.",
      "A imagem e a animação continuam.",
    ]),
    block("✦ CRIAR E CONVERTER", [
      `${p}fig · ${p}sticker — imagem ou vídeo`,
      "Pacote: nome de quem pediu",
      `Autor: ${BOT_EMOJI} ${BOT_NAME}`,
      `${p}to-image — figurinha em imagem`,
      `${p}to-gif — figurinha em GIF`,
      `${p}ttp texto · ${p}attp texto`,
    ]),
    block("☆ AUTOMÁTICO", [
      `${p}auto-sticker 1/0`,
      "↳ configuração de administração",
    ]),
  ],
};

export function menuMessage(section = "principal") {
  const body = menus[section] || menus.principal;
  const footer = section === "principal"
    ? `${p}menuadm · ${p}menudono · ${p}menufig`
    : `${p}menu — voltar`;
  return [PAVUNA_HEADER, ...body, `✧ *${footer}*`, "      ☆  ·  ✦  ·  ☆"].join("\n\n");
}
