import { PAVUNA_HEADER } from "./branding.js";
import { BOT_EMOJI, BOT_NAME, PREFIX } from "./config.js";
import { toSmallCaps } from "./utils/styledText.js";

const command = (name, hint = "") => `${PREFIX}${toSmallCaps(name)}${hint ? `  ${hint}` : ""}`;
const bare = (name, hint) => `*${name}*  ⤷ ${toSmallCaps(hint)}`;

function section(title, lines) {
  return [
    `╠═☠『 *${toSmallCaps(title)}* 』☠`,
    "║╭━━━━──────━━━━╮",
    ...lines.map((line) => `║╎⊹ ࣪ ˖ ${BOT_EMOJI} ▸ ${line}`),
    "║╰━━━━──────━━━━╯",
  ].join("\n");
}

export function menuIntro({ groupActive = true } = {}) {
  return [PAVUNA_HEADER,
    `${BOT_EMOJI} ▸ ${toSmallCaps("prefixo")}: *${PREFIX}*`,
    `${BOT_EMOJI} ▸ ${toSmallCaps("grupo")}: *${groupActive ? "on" : "off"}* ${groupActive ? "✅" : "⛔"}`,
    `${BOT_EMOJI} ▸ ${toSmallCaps("bot")}: *${BOT_NAME.toLowerCase()}*`,
  ].join("\n");
}

export function menuMessage(type = "principal", context = {}) {
  const menus = {
    principal: [
      `*${toSmallCaps("selecione uma categoria")}*`,
      section("menus", [
        command("menuadm"), command("menudono"), command("menufig"),
        command("menudl"), command("menubn"), command("menuia"),
        command("menuutil"), command("noprefix"), command("comandos"),
      ]),
    ],
    admin: [
      section("administracao", [
        command("abrir"), command("fechar"), command("delete"),
        command("mute", "@pessoa"), command("unmute", "@pessoa"),
        command("rebaixar", "@pessoa"), command("warn", "@pessoa"),
        command("unwarn", "@pessoa"), command("only-admin", "1/0"),
        command("totag", toSmallCaps("aviso")), command("link-grupo"),
      ]),
      section("filtros e avisos", [
        command("anti-link", "1/0"), command("anti-call", "1/0"),
        command("anti-image", "1/0"), command("anti-video", "1/0"),
        command("welcome", "1/0"), command("exit", "1/0"),
      ]),
    ],
    dono: [
      section("dono", [
        command("on"), command("off"), command("antinuke", "1/0"),
        command("promover", "@pessoa"), command("ban", "@pessoa"),
        command("get-group-id"), command("set-menu-image"),
        command("set-spider-api-token", toSmallCaps("token no privado")),
      ]),
    ],
    figurinhas: [
      section("figurinhas", [
        command("fig"), command("sticker"), command("to-image"), command("to-gif"),
        command("ttp", toSmallCaps("texto")), command("attp", toSmallCaps("texto")),
        command("brat", toSmallCaps("texto")), command("bratvid", toSmallCaps("texto")),
        command("rename", toSmallCaps("pacote / autor")), command("auto-sticker", "1/0"),
        bare("tk", "responda a figurinha"),
      ]),
      `☠ *${toSmallCaps("fig")}:* ${toSmallCaps("pacote com seu nome; autor")} ${BOT_EMOJI} ${BOT_NAME.toLowerCase()}`,
      `☠ *tk:* ${toSmallCaps("seu nome no pacote, autor vazio")}`,
    ],
    downloads: [
      section("downloads", [
        command("play", toSmallCaps("busca")), command("musica", toSmallCaps("busca")),
        command("buscar", toSmallCaps("musica busca")), command("playinfo"),
        command("play-audio", toSmallCaps("busca")), command("play-video", toSmallCaps("busca")),
        command("yt-mp3", "url"), command("yt-mp4", "url"),
        command("tik-tok", "url"), command("tik-tok-audio", "url"),
        command("instagram", "url"), command("facebook", "url"),
        command("x-twitter", "url"), command("pinterest", toSmallCaps("busca")),
        command("gerar-link"),
      ]),
    ],
    brincadeiras: [
      section("brincadeiras", [
        command("brincadeiras", "on/off/status"), command("menujogos"),
        command("menuinteracoes"), command("menurank"), command("menurelacoes"),
        command("menusocial"), command("menuresenha"),
        command("pontos"), command("rankjogos"), command("participar", "on/off"),
      ]),
    ],
    ia: [
      section("inteligencia artificial", [
        command("gpt-5-mini", toSmallCaps("pergunta")), command("gemini", toSmallCaps("pergunta")),
        command("deepseek", toSmallCaps("pergunta")), command("flux", toSmallCaps("descricao")),
        command("ia-sticker", toSmallCaps("descricao")), command("tts", toSmallCaps("texto")),
      ]),
    ],
    utilidades: [
      section("infos e utilidades", [
        command("ping"), command("perfil"), command("info", toSmallCaps("comando")),
        command("meu-lid"), command("cep", toSmallCaps("numero")), command("yt-search", toSmallCaps("busca")),
        command("transcrever"), command("to-mp3"), command("suporte", toSmallCaps("pergunta")),
      ]),
    ],
    atalhos: [
      section("sem prefixo", [
        bare("a", "abrir grupo"), bare("f", "fechar grupo"), bare("d", "apagar na resposta"),
        bare("l", "link com botao de copiar"), bare("t", "marcar todos sem listar nomes"),
        bare("tk", "reutilizar figurinha"),
      ]),
      `☠ ${toSmallCaps("a, f, d, l e t sao de administracao; tk e de membros.")}`,
    ],
  };
  const body = menus[type] || menus.principal;
  const back = type === "principal" ? "" : `║╎⊹ ࣪ ˖ ☠ ▸ ${command("menu", toSmallCaps("voltar"))}`;
  return [menuIntro(context), ...body, back, `╚═━═━═━ *${BOT_NAME.toLowerCase()}* ━═━═━☠`]
    .filter(Boolean).join("\n\n");
}
